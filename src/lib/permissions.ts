'use client';

import type { User } from "firebase/auth";
import { useDoc, useMemoFirebase, useCollection } from "@/firebase";
import { doc, collection } from "firebase/firestore";
import type { StaffMember, RolePermissions } from "./types";
import { allNavItems } from "./nav-items";
import { useMemo } from "react";
import { useUser } from "@/firebase";

const defaultPermissions: RolePermissions = {
    // Le Manager a accès à tout par défaut
    Manager: allNavItems.map(item => item.href), 
    
    // Le Pointeur a un accès limité
    Pointeur: [
        '/inventory',
        '/production',
        '/distribution',
    ],
    
    // Le Responsable PEC a accès à tout sauf la finance et les paramètres
    'Responsable PEC': allNavItems
        .filter(item => !['/cashflow', '/reports', '/settings', '/staff', '/payroll', '/procurement'].includes(item.href))
        .map(item => item.href),

    // Le RAF n'a accès qu'aux charges
    RAF: [
        '/procurement',
    ],
};


/**
 * Hook pour récupérer et calculer les permissions de l'utilisateur actuel.
 * Fusionne les permissions par défaut avec celles stockées dans Firestore.
 * @returns Un objet contenant `allowedRoutes` (un Set de strings) et `isLoading`.
 */
export function useUserPermissions() {
    const { user, isUserLoading: isAuthLoading } = useUser();
    
    // 1. Récupérer les données de l'employé pour l'utilisateur actuel afin de connaître son rôle.
    const userDocRef = useMemoFirebase(() => {
        if (!user?.uid) return null;
        return doc(collection(useDoc.firestore, 'employees'), user.uid);
    }, [user?.uid]);
    const { data: currentUserData, isLoading: isUserDocLoading } = useDoc<StaffMember>(userDocRef);
    const userRole = currentUserData?.role;

    // 2. Récupérer toutes les configurations de rôles depuis Firestore.
    const rolesQuery = useMemoFirebase(() => collection(useDoc.firestore, 'roles'), []);
    const { data: rolesData, isLoading: isRolesLoading } = useCollection<RolePermissions>(rolesQuery);

    const isLoading = isAuthLoading || isUserDocLoading || isRolesLoading;

    // 3. Calculer les permissions finales.
    const allowedRoutes = useMemo(() => {
        if (isLoading || !userRole) {
            return new Set<string>();
        }

        // Commence avec les permissions par défaut pour le rôle de l'utilisateur.
        const defaultRoutes = defaultPermissions[userRole] || [];
        const routes = new Set<string>(defaultRoutes);
        
        // Trouve la configuration spécifique du rôle dans les données de Firestore.
        const firestoreRoleConfig = rolesData?.find(r => r.id === userRole);

        // Si une configuration existe dans Firestore, elle remplace les permissions par défaut.
        if (firestoreRoleConfig?.allowedRoutes) {
            return new Set<string>(firestoreRoleConfig.allowedRoutes);
        }

        // Sinon, retourne les permissions par défaut.
        return routes;
    }, [isLoading, userRole, rolesData]);

    return { allowedRoutes, isLoading, userRole };
}
