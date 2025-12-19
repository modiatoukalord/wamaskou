
import * as logger from "firebase-functions/logger";
import {onCall, HttpsError} from "firebase-functions/v2/https";
import * as admin from "firebase-admin";

// Initialize Firebase Admin SDK
if (admin.apps.length === 0) {
  admin.initializeApp();
}
const firestore = admin.firestore();


/**
 * Deletes a user from Firebase Authentication and their corresponding
 * document in the 'employees' collection in Firestore.
 *
 * This function must be called by an authenticated user with a 'Manager' role.
 *
 * @param {object} data - The data passed to the function, expecting `userId`.
 * @param {onCall.CallableContext} context - The context of the call, including auth info.
 * @returns {Promise<{success: boolean, message?: string}>}
 * @throws {HttpsError} Throws an error if the caller is not authenticated, not a manager,
 * or if the `userId` is missing.
 */
export const deleteUserAccount = onCall(async (request) => {
  const {auth, data} = request;
  const {userId} = data;

  // 1. Authentication and Authorization Checks
  if (!auth) {
    logger.error("Attempted to delete user without authentication.");
    throw new HttpsError(
      "unauthenticated",
      "Vous devez être authentifié pour effectuer cette action.",
    );
  }

  if (!userId) {
    logger.error("User deletion called without providing a userId.");
    throw new HttpsError(
      "invalid-argument",
      "L'identifiant de l'utilisateur est requis.",
    );
  }

  const callerDocRef = firestore.collection("employees").doc(auth.uid);

  try {
    const callerDoc = await callerDocRef.get();
    if (!callerDoc.exists || callerDoc.data()?.role !== "Manager") {
      logger.warn(`User ${auth.uid} tried to delete user ${userId} without 'Manager' role.`);
      throw new HttpsError(
        "permission-denied",
        "Vous devez avoir le rôle de 'Manager' pour supprimer un utilisateur.",
      );
    }
  } catch (error) {
    logger.error("Error checking caller's role:", error);
    if (error instanceof HttpsError) throw error; // Re-throw HttpsError
    throw new HttpsError(
      "internal",
      "Impossible de vérifier vos permissions.",
    );
  }

  // 2. Perform Deletion
  const employeeDocRef = firestore.collection("employees").doc(userId);

  try {
    logger.info(`Manager ${auth.uid} is deleting user ${userId}...`);

    // Delete from Firebase Authentication
    await admin.auth().deleteUser(userId);
    logger.info(`Successfully deleted user ${userId} from Authentication.`);

  } catch (error: any) {
    logger.error(`Failed to delete user ${userId} from Authentication:`, error);
    // If the user doesn't exist in Auth, we can still proceed to delete from Firestore.
    if (error.code !== "auth/user-not-found") {
      // For other auth errors, we stop and throw.
      throw new HttpsError(
        "internal",
        "Une erreur est survenue lors de la suppression de l'utilisateur de l'authentification.",
      );
    }
    logger.warn(`User ${userId} not found in Authentication. Proceeding to delete from Firestore.`);
  }

  try {
    // Delete from Firestore 'employees' collection
    await employeeDocRef.delete();
    logger.info(`Successfully deleted employee document ${userId} from Firestore.`);

    return {
      success: true,
      message: `L'utilisateur ${userId} a été supprimé avec succès.`,
    };
  } catch (error) {
     logger.error(`Failed to delete employee document ${userId} from Firestore:`, error);
     throw new HttpsError(
        "internal",
        "Une erreur est survenue lors de la suppression de la fiche employé.",
      );
  }
});

/**
 * Deletes a procurement-related expense and reverses the associated inventory changes.
 *
 * This function must be called by an authenticated user with a 'Manager' or 'RAF' role.
 *
 * @param {object} data - The data passed to the function, expecting `expenseId`.
 * @param {onCall.CallableContext} context - The context of the call, including auth info.
 * @returns {Promise<{success: boolean, message: string}>}
 * @throws {HttpsError} Throws errors for unauthenticated, permission-denied, or invalid arguments.
 */
export const deleteProcurementExpense = onCall(async (request) => {
  const {auth, data} = request;
  const {expenseId} = data;

  // 1. Authentication and Authorization Checks
  if (!auth) {
    throw new HttpsError("unauthenticated", "Vous devez être authentifié.");
  }

  const callerDoc = await firestore.collection("employees").doc(auth.uid).get();
  const callerRole = callerDoc.data()?.role;
  if (callerRole !== "Manager" && callerRole !== "RAF") {
    throw new HttpsError("permission-denied", "Vous n'avez pas les permissions nécessaires.");
  }

  if (!expenseId) {
    throw new HttpsError("invalid-argument", "L'ID de la dépense est manquant.");
  }

  // 2. Transaction to reverse changes
  try {
    await firestore.runTransaction(async (transaction) => {
      // a. Find the inventory movement related to this expense
      const movementsRef = firestore.collection("inventoryMovements");
      const movementQuery = movementsRef.where("relatedDocId", "==", expenseId).limit(1);
      const movementSnapshot = await transaction.get(movementQuery);

      if (movementSnapshot.empty) {
        // If no movement is found, maybe it was already deleted or this is an old expense.
        // We will just delete the expense itself.
        logger.warn(`No inventory movement found for expenseId: ${expenseId}. Deleting expense only.`);
        const expenseRef = firestore.collection("expenses").doc(expenseId);
        transaction.delete(expenseRef);
        return;
      }

      const movementDoc = movementSnapshot.docs[0];
      const movementData = movementDoc.data();
      const {itemId, quantityChange} = movementData;

      if (!itemId || typeof quantityChange !== "number") {
        throw new Error("Mouvement d'inventaire invalide trouvé.");
      }

      // b. Get the inventory item to reverse the stock change
      const itemRef = firestore.collection("inventoryItems").doc(itemId);
      const itemDoc = await transaction.get(itemRef);

      if (!itemDoc.exists) {
        // If item does not exist, we can't update its stock. Log and proceed to delete expense/movement.
        logger.error(`Inventory item ${itemId} not found for movement ${movementDoc.id}.`);
      } else {
        const currentQuantity = itemDoc.data()?.quantity || 0;
        const newQuantity = currentQuantity - quantityChange;
        transaction.update(itemRef, {quantity: newQuantity < 0 ? 0 : newQuantity});
      }

      // c. Delete the expense and the movement log
      transaction.delete(movementDoc.ref);
      transaction.delete(firestore.collection("expenses").doc(expenseId));
    });

    logger.info(`Successfully deleted expense ${expenseId} and reversed inventory by user ${auth.uid}.`);
    return {success: true, message: "L'achat a été supprimé et le stock a été mis à jour."};
  } catch (error: any) {
    logger.error("Error during procurement expense deletion transaction:", error);
    throw new HttpsError("internal", error.message || "Une erreur est survenue lors de la suppression.");
  }
});
