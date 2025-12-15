
'use server';
/**
 * @fileOverview Firebase Cloud Functions for user management.
 */

import { getFunctions, httpsCallable, connectFunctionsEmulator } from 'firebase/functions';
import { initializeFirebase } from '@/firebase';

// Initialize services
const { firebaseApp } = initializeFirebase();
const functions = getFunctions(firebaseApp);

// Connect to the emulator in development
if (process.env.NODE_ENV === 'development') {
    // Note: The host and port must match your local functions emulator configuration.
    // By default, this is localhost:5001
    try {
        // connectFunctionsEmulator(functions, 'localhost', 5001);
    } catch(e) {
        console.log("Could not connect to functions emulator. This is probably fine.");
    }
}

// Type definitions for the callable function
interface DeleteUserParams {
  userId: string;
}

interface DeleteUserResult {
  success: boolean;
  message?: string;
  error?: string;
}

/**
 * Calls the `deleteUserAccount` Cloud Function to securely delete a user's
 * authentication account and their associated data from Firestore.
 * This function should only be callable by an authenticated user with a 'Manager' role.
 *
 * @param {DeleteUserParams} data - The user ID to delete.
 * @returns {Promise<DeleteUserResult>} The result of the operation.
 */
export const deleteUserAccount = httpsCallable<DeleteUserParams, DeleteUserResult>(functions, 'deleteUserAccount');
