
'use client';
/**
 * @fileOverview Client-side interface for calling Firebase Cloud Functions.
 */

import { getFunctions, httpsCallable } from 'firebase/functions';
import { useFirebase } from '@/firebase';
import type { Expense } from '@/lib/types';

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


// Types for deleteProcurementExpense function
interface DeleteProcurementParams {
  expenseId: string;
}

interface DeleteProcurementResult {
  success: boolean;
  message: string;
}

/**
 * Provides a hook to get a callable reference to the `deleteProcurementExpense` Cloud Function.
 * @returns A function to call the `deleteProcurementExpense` Cloud Function.
 */
export function useDeleteProcurementExpense() {
    const { firebaseApp } = useFirebase();
    const functions = getFunctions(firebaseApp);
    return httpsCallable<DeleteProcurementParams, DeleteProcurementResult>(functions, 'deleteProcurementExpense');
}


// Types for updateProcurementExpense function
interface UpdateProcurementParams {
  expenseId: string;
  updates: Partial<Omit<Expense, 'id' | 'category'>>;
  newMovement: {
    ingredientId: string;
    ingredientName: string;
    quantityChange: number;
  };
}

interface UpdateProcurementResult {
  success: boolean;
  message: string;
}


/**
 * Provides a hook to get a callable reference to the `updateProcurementExpense` Cloud Function.
 * @returns A function to call the `updateProcurementExpense` Cloud Function.
 */
export function useUpdateProcurementExpense() {
    const { firebaseApp } = useFirebase();
    const functions = getFunctions(firebaseApp);
    return httpsCallable<UpdateProcurementParams, UpdateProcurementResult>(functions, 'updateProcurementExpense');
}
    
