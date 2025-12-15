
'use server';

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { admin } from '@/firebase/admin';
import { Firestore } from 'firebase-admin/firestore';

const CreateEmployeeInputSchema = z.object({
    email: z.string().email(),
    password: z.string().min(6),
    name: z.string(),
    poste: z.string(),
    role: z.string().nullable(),
});

const CreateEmployeeOutputSchema = z.object({
    success: z.boolean(),
    uid: z.string().optional(),
    message: z.string().optional(),
});

export async function createEmployee(input: z.infer<typeof CreateEmployeeInputSchema>) {
    return createEmployeeFlow(input);
}

const createEmployeeFlow = ai.defineFlow(
    {
        name: 'createEmployeeFlow',
        inputSchema: CreateEmployeeInputSchema,
        outputSchema: CreateEmployeeOutputSchema,
    },
    async (input) => {
        try {
            const auth = admin.auth();
            const firestore: Firestore = admin.firestore();

            // 1. Create user in Firebase Authentication
            const userRecord = await auth.createUser({
                email: input.email,
                password: input.password,
                displayName: input.name,
            });

            // 2. Create employee document in Firestore
            const employeeDocRef = firestore.collection('employees').doc(userRecord.uid);
            await employeeDocRef.set({
                name: input.name,
                email: input.email,
                poste: input.poste,
                role: input.role,
                // Do not store password hash here
            });

            return {
                success: true,
                uid: userRecord.uid,
            };
        } catch (error: any) {
            let message = "Une erreur inconnue s'est produite.";
            if (error.code === 'auth/email-already-exists') {
                message = "Cette adresse e-mail est déjà utilisée par un autre compte.";
            } else if (error.code === 'auth/invalid-password') {
                message = "Le mot de passe doit contenir au moins 6 caractères.";
            } else {
                 message = error.message || message;
            }
            
            return {
                success: false,
                message,
            };
        }
    }
);
