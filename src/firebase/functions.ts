
'use client';
/**
 * @fileOverview Client-side interface for calling Firebase Cloud Functions.
 */

import { getFunctions, httpsCallable } from 'firebase/functions';
import { useFirebase } from '@/firebase';

// Type definitions for the callable function
interface DeleteUserParams {
  userId: string;
}

interface DeleteUserResult {
  success: boolean;
  message?: string;
}

/**
 * Provides a hook to get a callable reference to the `deleteUserAccount` Cloud Function.
 * This hook should be used within a component that is a child of FirebaseProvider.
 *
 * @returns A function that, when called with a userId, invokes the Cloud Function.
 */
export function useDeleteUserAccount() {
    const { firebaseApp } = useFirebase();
    // It's safe to call getFunctions here because this hook will only be
    // executed within a component that has access to the initialized FirebaseApp.
    const functions = getFunctions(firebaseApp);
    return httpsCallable<DeleteUserParams, DeleteUserResult>(functions, 'deleteUserAccount');
}
    