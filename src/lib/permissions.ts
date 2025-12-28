
'use client';

import { useMemo } from "react";
import { useFirebase, useUser, useDoc, useCollection, useMemoFirebase } from "@/firebase";
import { doc, collection } from "firebase/firestore";
import type { StaffMember, Role, RolePermissions } from "./types";
import { usePathname } from "next/navigation";


const allNavItems = [
  { href: '/pos', label: 'Points de Vente' },
  { href: '/inventory', label: 'Inventaire' },
  { href: '/production', label: 'Production' },
  { href: '/distribution', label: 'Distribution' },
  { href: '/procurement', label: 'Charges opérationnelles' },
  { href: '/staff', label: 'Personnel' },
  { href: '/schedule', label: 'Planning'},
  { href: '/reports', label: 'Rapports' },
  { href: '/cashflow', label: 'Flux de Trésorerie' },
  { href: '/payroll', label: 'Paie' },
  { href: '/settings', label: 'Paramètres' },
  { href: '/recipes', label: 'Recettes' },
  { href: '/transfers', label: 'Virements de Compte' },
  { href: '/journal', label: 'Journal' },
];


const defaultPermissions: Record<Role, Set<string>> = {
    // Le Manager a accès à tout par défaut
    Manager: new Set(allNavItems.map(item => item.href)), 
    
    // Le Pointeur a maintenant accès en lecture à l'inventaire et aux points de vente
    Pointeur: new Set([
        '/production',
        '/distribution',
        '/inventory',
        '/pos',
    ]),
    
    'Responsable PEC': new Set(allNavItems
        .filter(item => !['/settings', '/staff', '/journal', '/transfers'].includes(item.href))
        .map(item => item.href)),

    // Le RAF n'a accès à la plupart des pages en lecture seule, sauf personnel et paramètres.
    RAF: new Set(allNavItems
        .filter(item => !['/settings', '/staff', '/journal', '/transfers'].includes(item.href))
        .map(item => item.href)),
};


/**
 * Hook pour récupérer et calculer les permissions de l'utilisateur actuel.
 * Fusionne les permissions par défaut avec celles stockées dans Firestore.
 * @returns Un objet contenant `allowedRoutes` (un Set de strings) et `isLoading`.
 */
export function useUserPermissions() {
    const { firestore } = useFirebase();
    const { user, isUserLoading: isAuthLoading } = useUser();
    
    // 1. Récupérer les données de l'employé pour l'utilisateur actuel afin de connaître son rôle.
    const userDocRef = useMemoFirebase(() => {
        if (!user?.uid || !firestore) return null;
        return doc(firestore, 'employees', user.uid);
    }, [user?.uid, firestore]);
    const { data: currentUserData, isLoading: isUserDocLoading } = useDoc<StaffMember>(userDocRef);
    const userRole = currentUserData?.role;

    // 2. Récupérer toutes les configurations de rôles depuis Firestore.
    const rolesQuery = useMemoFirebase(() => {
        // CORRECTION : On s'assure que l'utilisateur est authentifié avant de lancer la requête
        if (!firestore || !user?.uid) return null;
        return collection(firestore, 'roles');
    }, [firestore, user?.uid]);
    const { data: rolesData, isLoading: isRolesLoading } = useCollection<RolePermissions>(rolesQuery);

    const isLoading = isAuthLoading || isUserDocLoading || isRolesLoading;

    // 3. Calculer les permissions finales.
    const allowedRoutes = useMemo(() => {
        if (isLoading || !userRole) {
            return new Set<string>();
        }

        // Trouve la configuration spécifique du rôle dans les données de Firestore.
        const firestoreRoleConfig = rolesData?.find(r => r.id === userRole);
        
        // Si une configuration existe dans Firestore, elle est prioritaire.
        if (firestoreRoleConfig?.allowedRoutes) {
            return new Set<string>(firestoreRoleConfig.allowedRoutes);
        }

        // Sinon, retourne les permissions par défaut.
        return defaultPermissions[userRole] || new Set<string>();

    }, [isLoading, userRole, rolesData]);

    return { allowedRoutes, isLoading, userRole };
}


export function useHasPermission(route: string) {
    const { allowedRoutes, isLoading } = useUserPermissions();
    const pathname = usePathname();
    const targetRoute = route || pathname;

    const hasPermission = useMemo(() => {
        if (isLoading) return false;
        if (targetRoute === '/') return true; // Always allow homepage
        return allowedRoutes.has(targetRoute);
    }, [isLoading, allowedRoutes, targetRoute]);

    return { hasPermission, isLoading };
}
