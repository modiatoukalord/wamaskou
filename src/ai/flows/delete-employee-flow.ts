
'use server';

/**
 * @fileOverview A flow for securely deleting an employee.
 * This flow uses the Firebase Admin SDK to delete a user from Authentication
 * and their corresponding document from Firestore.
 */

import { admin } from '@/firebase/admin';
import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { getFirestore } from 'firebase-admin/firestore';

const DeleteEmployeeInputSchema = z.object({
  employeeId: z.string().describe('The UID of the employee to delete.'),
});
export type DeleteEmployeeInput = z.infer<typeof DeleteEmployeeInputSchema>;

const DeleteEmployeeOutputSchema = z.object({
  message: z.string(),
});
export type DeleteEmployeeOutput = z.infer<typeof DeleteEmployeeOutputSchema>;

// Exported wrapper function to be called from the client
export async function deleteEmployee(input: DeleteEmployeeInput): Promise<DeleteEmployeeOutput> {
  return deleteEmployeeFlow(input);
}

const deleteEmployeeFlow = ai.defineFlow(
  {
    name: 'deleteEmployeeFlow',
    inputSchema: DeleteEmployeeInputSchema,
    outputSchema: DeleteEmployeeOutputSchema,
  },
  async (input) => {
    const { employeeId } = input;
    const auth = admin.auth();
    const firestore = getFirestore();

    try {
      // 1. Delete user from Firebase Authentication
      await auth.deleteUser(employeeId);

      // 2. Delete user document from Firestore
      const employeeDocRef = firestore.collection('employees').doc(employeeId);
      await employeeDocRef.delete();

      return {
        message: `Successfully deleted employee with ID: ${employeeId}`,
      };
    } catch (error: any) {
      console.error('Error deleting employee:', error);
      // It's important to throw the error so the client knows the operation failed.
      throw new Error(`Failed to delete employee: ${error.message}`);
    }
  }
);
