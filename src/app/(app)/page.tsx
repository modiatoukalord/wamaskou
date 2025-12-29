'use client';

import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Users, Package, ShoppingCart, Warehouse, LineChart, Store, Settings, BarChart3, Receipt, Truck, ClipboardList, CalendarDays, Landmark, BookOpen, ArrowRightLeft } from "lucide-react";
import React, { useMemo } from 'react';
import { useUserPermissions, allNavItems } from '@/lib/permissions';


export default function DashboardPage() {
    const { allowedRoutes, isLoading: isLoadingPermissions } = useUserPermissions();

    const navItems = useMemo(() => {
        if (isLoadingPermissions) return [];
        const permittedRoutes = new Set(allowedRoutes);
        return allNavItems.filter(item => permittedRoutes.has(item.href));
    }, [allowedRoutes, isLoadingPermissions]);

  if (isLoadingPermissions) {
    return (
        <div className="space-y-6">
            <div className="text-center">
                <h1 className="text-4xl font-headline font-bold tracking-tight text-foreground">Tableau de Bord</h1>
                <p className="text-muted-foreground mt-2">Chargement de votre espace de travail...</p>
            </div>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {[...Array(8)].map((_, i) => (
                    <Card key={i} className="h-48 animate-pulse bg-muted/50"></Card>
                ))}
            </div>
        </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="text-4xl font-headline font-bold tracking-tight text-foreground">Tableau de Bord</h1>
        <p className="text-muted-foreground mt-2">Bienvenue ! Voici un aperçu de votre activité.</p>
      </div>

       <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {navItems.map(item => (
                <Link href={item.href} key={item.href}>
                    <Card className="group h-full flex flex-col hover:border-primary transition-all duration-200 hover:shadow-lg">
                        <CardHeader>
                            <div className="flex items-center gap-4">
                                <div className="bg-primary/10 text-primary p-3 rounded-lg">
                                    <item.icon className="w-6 h-6" />
                                </div>
                                <div>
                                    <CardTitle className="font-headline text-xl">{item.label}</CardTitle>
                                </div>
                            </div>
                        </CardHeader>
                         <CardContent className="flex-grow">
                             <p className="text-sm text-muted-foreground">{item.description}</p>
                        </CardContent>
                    </Card>
                </Link>
            ))}
       </div>
    </div>
  );
}
