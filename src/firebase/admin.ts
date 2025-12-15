
import * as admin from 'firebase-admin';

if (!admin.apps.length) {
  // When running in a Google Cloud environment, the SDK automatically
  // detects the service account and uses it to initialize.
  admin.initializeApp();
}

export { admin };
