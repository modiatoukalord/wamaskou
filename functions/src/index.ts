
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
    const { auth, data } = request;
    const { expenseId } = data;

    // 1. Authentication and Authorization Checks
    if (!auth) {
        throw new HttpsError("unauthenticated", "Vous devez être authentifié.");
    }

    const callerDoc = await firestore.collection("employees").doc(auth.uid).get();
    const callerRole = callerDoc.data()?.role;
    if (callerRole !== "Manager" && callerRole !== "RAF") {
        // Return a structured error for permission issues
        throw new HttpsError(
            "permission-denied",
            "Vous n'avez pas les permissions nécessaires.",
            { operation: 'delete', path: `expenses/${expenseId}` } // Pass context to the client
        );
    }

    if (!expenseId) {
        throw new HttpsError("invalid-argument", "L'ID de la dépense est manquant.");
    }

    // 2. Transaction to reverse changes
    try {
        await firestore.runTransaction(async (transaction) => {
            const expenseRef = firestore.collection("expenses").doc(expenseId);
            const expenseDoc = await transaction.get(expenseRef);

            if (!expenseDoc.exists) {
                throw new Error("Dépense non trouvée.");
            }

            // Find related inventory movement
            const movementsRef = firestore.collection("inventoryMovements");
            const movementQuery = movementsRef.where("relatedDocId", "==", expenseId);
            const movementSnapshot = await transaction.get(movementQuery);

            if (movementSnapshot.empty) {
                logger.warn(`No inventory movement found for expenseId: ${expenseId}. Deleting expense only.`);
                transaction.delete(expenseRef);
                return;
            }

            movementSnapshot.forEach(movementDoc => {
                const movementData = movementDoc.data();
                const { itemId, quantityChange } = movementData;

                if (!itemId || typeof quantityChange !== "number") {
                    throw new Error(`Mouvement d'inventaire invalide (${movementDoc.id}).`);
                }

                const itemRef = firestore.collection("inventoryItems").doc(itemId);
                transaction.update(itemRef, {
                    quantity: admin.firestore.FieldValue.increment(-quantityChange)
                });
                
                transaction.delete(movementDoc.ref);
            });
            
            transaction.delete(expenseRef);
        });

        logger.info(`Successfully deleted expense ${expenseId} and reversed inventory by user ${auth.uid}.`);
        return { success: true, message: "L'achat a été supprimé et le stock a été mis à jour." };
    } catch (error: any) {
        logger.error("Error during procurement expense deletion transaction:", error);
        
        // Check if the error is due to a failed precondition (e.g., item not found during transaction)
        if (error.code === 'ABORTED' || error.message.includes("not found")) {
            throw new HttpsError("aborted", "L'opération a échoué car un article lié n'a pas pu être trouvé. Veuillez réessayer.");
        }

        throw new HttpsError("internal", error.message || "Une erreur est survenue lors de la suppression.");
    }
});


/**
 * Updates a procurement expense and adjusts inventory accordingly.
 */
export const updateProcurementExpense = onCall(async (request) => {
    const { auth, data } = request;
    const { expenseId, updates, newMovement } = data;

    if (!auth) {
        throw new HttpsError("unauthenticated", "Vous devez être authentifié.");
    }

    const callerDoc = await firestore.collection("employees").doc(auth.uid).get();
    const callerRole = callerDoc.data()?.role;
    if (callerRole !== "Manager" && callerRole !== "RAF" && callerRole !== "Responsable PEC") {
        throw new HttpsError("permission-denied", "Permissions insuffisantes pour cette action.");
    }

    if (!expenseId || !updates || !newMovement) {
        throw new HttpsError("invalid-argument", "Les arguments de la fonction sont incomplets.");
    }

    try {
        await firestore.runTransaction(async (transaction) => {
            const expenseRef = firestore.collection("expenses").doc(expenseId);
            const movementQuery = firestore.collection("inventoryMovements").where("relatedDocId", "==", expenseId);
            
            // 1. Get old movement to revert it
            const oldMovementSnapshot = await transaction.get(movementQuery);
            if (oldMovementSnapshot.empty) {
                throw new Error("Mouvement d'inventaire original non trouvé.");
            }
            const oldMovementDoc = oldMovementSnapshot.docs[0];
            const oldMovementData = oldMovementDoc.data();
            const { itemId: oldItemId, quantityChange: oldQuantityChange } = oldMovementData;
            
            if (!oldItemId || typeof oldQuantityChange !== "number") {
                throw new Error("Ancien mouvement d'inventaire invalide.");
            }

            const oldItemRef = firestore.collection("inventoryItems").doc(oldItemId);
            
            // 2. Revert old stock change
            transaction.update(oldItemRef, {
                quantity: admin.firestore.FieldValue.increment(-oldQuantityChange)
            });

            // 3. Apply new stock change
            const newItemRef = firestore.collection("inventoryItems").doc(newMovement.ingredientId);
            transaction.update(newItemRef, {
                quantity: admin.firestore.FieldValue.increment(newMovement.quantityChange)
            });

            // 4. Update the expense document
            transaction.update(expenseRef, updates);

            // 5. Update the inventory movement document
            const { newQuantity: oldDocNewQuantity, ...restOfOldMovement } = oldMovementData; // remove old newQuantity
            const newDoc = await transaction.get(newItemRef);
            const newItemQuantity = newDoc.data()?.quantity || 0;

            transaction.update(oldMovementDoc.ref, {
                ...restOfOldMovement,
                itemId: newMovement.ingredientId,
                itemName: newMovement.ingredientName,
                quantityChange: newMovement.quantityChange,
                date: updates.date, // Also update date on movement
                newQuantity: newItemQuantity + newMovement.quantityChange
            });
        });

        logger.info(`Successfully updated expense ${expenseId} and inventory by user ${auth.uid}.`);
        return { success: true, message: "L'achat et le stock ont été mis à jour avec succès." };
    } catch (error: any) {
        logger.error(`Error updating procurement expense ${expenseId}:`, error);
        throw new HttpsError("internal", error.message || "Une erreur est survenue lors de la mise à jour.");
    }
});
