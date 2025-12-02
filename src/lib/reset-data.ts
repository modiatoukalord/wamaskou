'use client';

import { Firestore, collection, getDocs, writeBatch, WriteBatch } from 'firebase/firestore';

// Liste de toutes les collections de premier niveau à vider.
const COLLECTIONS_TO_RESET = [
    'orders',
    'pointsOfSale',
    'products',
    'inventoryItems',
    'inventoryLogs',
    'inventoryMovements',
    'expenses',
    'employees',
    'schedules',
    'productionLogs',
    'distributionLogs',
    'payrollTransactions',
    'recipes',
];

/**
 * Supprime tous les documents d'une collection donnée en utilisant un batch.
 * @param db - L'instance de Firestore.
 * @param batch - Le WriteBatch à utiliser.
 * @param collectionName - Le nom de la collection à vider.
 */
async function deleteCollection(db: Firestore, batch: WriteBatch, collectionName: string): Promise<void> {
    const collectionRef = collection(db, collectionName);
    const snapshot = await getDocs(collectionRef);
    if (snapshot.empty) {
        return; // Rien à faire
    }
    snapshot.docs.forEach(doc => {
        batch.delete(doc.ref);
    });
}

/**
 * Réinitialise toutes les données de l'application en supprimant tous les documents
 * de toutes les collections spécifiées.
 * @param db - L'instance de Firestore.
 */
export async function resetAllData(db: Firestore): Promise<void> {
    console.log('Starting data reset...');
    const batch = writeBatch(db);

    // Supprimer toutes les collections de premier niveau
    for (const collectionName of COLLECTIONS_TO_RESET) {
        console.log(`Preparing to delete collection: ${collectionName}`);
        await deleteCollection(db, batch, collectionName);
    }
    
    // Note: La suppression des sous-collections comme 'procurementItems' est plus complexe.
    // Pour une réinitialisation de test, la suppression des collections parentes est souvent suffisante.
    // Si des sous-collections orphelines posent problème, il faudrait une fonction récursive.
    // Pour cet usage, nous gardons la simplicité.

    // Commit le batch pour effectuer toutes les suppressions en une seule opération atomique.
    await batch.commit();
    console.log('Data reset complete.');
}
