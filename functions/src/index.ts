
import * as logger from "firebase-functions/logger";
import {onCall, HttpsError} from "firebase-functions/v2/https";
import * as admin from "firebase-admin";

// Initialize Firebase Admin SDK
if (admin.apps.length === 0) {
  admin.initializeApp();
}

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

  const firestore = admin.firestore();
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
    throw new HttpsError(
      "internal",
      "Impossible de vérifier vos permissions.",
    );
  }

  // 2. Perform Deletion
  try {
    logger.info(`Manager ${auth.uid} is deleting user ${userId}...`);

    // Delete from Firebase Authentication
    await admin.auth().deleteUser(userId);
    logger.info(`Successfully deleted user ${userId} from Authentication.`);

    // Delete from Firestore 'employees' collection
    const employeeDocRef = firestore.collection("employees").doc(userId);
    await employeeDocRef.delete();
    logger.info(`Successfully deleted employee document ${userId} from Firestore.`);

    // Optionally, you might want to delete data in other collections
    // associated with the user, like their schedule, etc. This is a
    // more advanced topic involving batch writes or further function calls.
    // For now, we only delete the main employee record.

    return {
      success: true,
      message: `L'utilisateur ${userId} a été supprimé avec succès.`,
    };
  } catch (error) {
    logger.error(`Failed to delete user ${userId}:`, error);

    // Provide a more specific error message based on the caught error
    if (error instanceof Error && "code" in error) {
      const firebaseError = error as { code: string; message: string };
      if (firebaseError.code === "auth/user-not-found") {
        throw new HttpsError("not-found", "L'utilisateur à supprimer n'existe pas dans Firebase Authentication.");
      }
    }
    // Generic error for other failures
    throw new HttpsError(
      "internal",
      "Une erreur est survenue lors de la suppression de l'utilisateur.",
    );
  }
});

    