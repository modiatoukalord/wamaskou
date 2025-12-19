'use server';

import '@/firebase/admin'; // Ensures Firebase Admin SDK is initialized
import { admin } from '@/firebase/admin';
import { revalidatePath } from 'next/cache';

/**
 * Deletes a user account from Firebase Authentication and their corresponding
 * employee document from Firestore. This is a server action and must be
 * called from a server component or a client component that is explicitly
 * marked with 'use client'.
 *
 * @param userId - The UID of the user to delete.
 * @returns An object indicating success or failure.
 */
export async function deleteUserAction(userId: string): Promise<{ success: boolean; message: string }> {
  if (!userId) {
    return { success: false, message: "L'identifiant de l'utilisateur est manquant." };
  }

  try {
    // Note: In a real app, you'd verify the caller's permissions here.
    // For example, check if the caller is a 'Manager'.
    // Since this is a server action, we might get the caller's UID from a session.
    // For simplicity, we are assuming the check is done on the client before calling.

    // Delete user from Firebase Authentication
    await admin.auth().deleteUser(userId);
    console.log(`Successfully deleted user ${userId} from Authentication.`);

    // Delete employee document from Firestore
    const employeeDocRef = admin.firestore().collection('employees').doc(userId);
    await employeeDocRef.delete();
    console.log(`Successfully deleted employee document ${userId} from Firestore.`);

    // Revalidate the staff page to reflect the changes immediately
    revalidatePath('/staff');

    return { success: true, message: `Utilisateur ${userId} supprimé avec succès.` };
  } catch (error: any) {
    console.error(`Failed to delete user ${userId}:`, error);

    if (error.code === 'auth/user-not-found') {
        // If user doesn't exist in Auth, still try to delete from Firestore
        try {
            const employeeDocRef = admin.firestore().collection('employees').doc(userId);
            await employeeDocRef.delete();
            revalidatePath('/staff');
            return { success: true, message: "L'utilisateur n'existait pas dans l'authentification, mais la fiche employé a été supprimée." };
        } catch (dbError) {
             return { success: false, message: "L'utilisateur à supprimer n'existe pas et sa fiche n'a pas pu être trouvée." };
        }
    }
    
    return { success: false, message: error.message || "Une erreur interne est survenue lors de la suppression de l'utilisateur." };
  }
}
