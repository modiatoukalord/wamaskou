
'use client';

import { useMemo } from "react";
import { useFirebase, useUser, useDoc, useCollection, useMemoFirebase } from "@/firebase";
import { doc, collection } from "firebase/firestore";
import type { StaffMember, Role, RolePermissions } from "./types";
import { usePathname } from "next/navigation";
import { Archive, Users, LineChart, Store, Settings, BarChart3, Receipt, Truck, ClipboardList, CalendarDays, Landmark, Package, ShoppingCart, Warehouse, BookOpen, ArrowRightLeft, LucideIcon } from "lucide-react";


export const allNavItems: { href: string; label: string, icon: LucideIcon }[] = [
  { href: '/pos', label: 'Points de Vente', icon: Store },
  { href: '/inventory', label: 'Inventaire', icon: Archive },
  { href: '/production', label: 'Production', icon: ClipboardList },
  { href: '/distribution', label: 'Distribution', icon: Truck },
  { href: '/procurement', label: 'Charges', icon: Receipt },
  { href: '/staff', label: 'Personnel', icon: Users },
  { href: '/schedule', label: 'Planning', icon: CalendarDays},
  { href: '/reports', label: 'Rapports', icon: LineChart },
  { href: '/cashflow', label: 'Flux de Trésorerie', icon: BarChart3 },
  { href: '/payroll', label: 'Paie', icon: Landmark },
  { href: '/transfers', label: 'Virements', icon: ArrowRightLeft },
  { href: '/journal', label: 'Journal', icon: BookOpen },
  { href: '/settings', label: 'Paramètres', icon: Settings },
  { href: '/recipes', label: 'Recettes', icon: BookOpen },
];


const defaultPermissions: Record<Role, Set<string>> = {
    // Le Manager a accès à tout par défaut
    Manager: new Set(allNavItems.map(item => item.href)), 
    
    Pointeur: new Set([
        '/production',
        '/distribution',
        '/pos',
    ]),
    
    'Responsable PEC': new Set(allNavItems
        .filter(item => !['/settings', '/staff', '/journal', '/transfers', '/schedule'].includes(item.href))
        .map(item => item.href)
    ).add('/cashflow').add('/payroll'),

    RAF: new Set([
        '/cashflow',
        '/reports',
        '/pos',
        '/production',
        '/distribution',
        '/procurement',
        '/inventory',
        '/recipes',
        '/payroll',
    ]),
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
            return new Set(firestoreRoleConfig.allowedRoutes);
        }
        
        // Sinon, on utilise les permissions par défaut codées en dur.
        return defaultPermissions[userRole] || new Set<string>();

    }, [isLoading, userRole, rolesData]);

    return {
        userRole,
        allowedRoutes,
        isLoading,
    };
}
