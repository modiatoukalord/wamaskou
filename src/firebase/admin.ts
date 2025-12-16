
import * as admin from 'firebase-admin';

// Check if the app is already initialized to prevent errors
if (!admin.apps.length) {
  try {
    // Try to initialize with service account from environment variables
    // This is the recommended way for environments like Vercel
    if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          // Replace escaped newlines in the private key
          privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        }),
      });
    } else {
      // Fallback for environments where auto-discovery of credentials might work (e.g., Google Cloud Run)
      // This might throw an error in local dev if env vars are not set, which is expected.
      console.warn("Firebase Admin SDK is initializing without explicit credentials. This might fail if not in a supported Google Cloud environment.");
      admin.initializeApp();
    }
  } catch (error: any) {
    console.error("Firebase Admin SDK initialization failed:", error);
    // Provide a more helpful error message for local development
    if (error.code === 'app/invalid-credential' || error.message.includes('Failed to parse service account')) {
        console.error(`
        ***********************************************************************
        * FAILED TO INITIALIZE FIREBASE ADMIN SDK                             *
        *---------------------------------------------------------------------*
        * Please ensure you have a .env.local file with the following         *
        * variables set correctly:                                            *
        *   - FIREBASE_PROJECT_ID                                             *
        *   - FIREBASE_CLIENT_EMAIL                                           *
        *   - FIREBASE_PRIVATE_KEY                                            *
        * You can find these in your Firebase project settings under          *
        * "Service accounts" > "Generate new private key".                    *
        ***********************************************************************
        `);
    }
  }
}

export { admin };
