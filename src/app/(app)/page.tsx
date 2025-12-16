
'use client';

import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Archive, Users, LineChart, Store, Settings, BarChart3, Receipt, Truck, ClipboardList, CalendarDays, Landmark, Package, ShoppingCart, Warehouse, BookOpen, ChevronDown } from "lucide-react";
import React, { useMemo } from 'react';
import { useFirebase, useCollection, useMemoFirebase, useUser } from "@/firebase";
import { collection, doc } from "firebase/firestore";
import type { ProductionLog, DistributionLog, Sale, StaffMember } from "@/lib/types";
import { useDoc } from '@/firebase';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';


const allNavItems = [
  { href: '/pos', label: 'Points de Vente', icon: Store, description: "Analyser la performance de chaque boutique.", roles: ['Manager'] },
  { href: '/inventory', label: 'Inventaire', icon: Archive, description: "Gérer les ingrédients et les produits finis.", roles: ['Manager', 'Pointeur'] },
  { href: '/production', label: 'Production', icon: ClipboardList, description: "Suivre la production journalière et les pertes.", roles: ['Manager', 'Pointeur'] },
  { href: '/distribution', label: 'Distribution', icon: Truck, description: "Répartir la production entre les points de vente.", roles: ['Manager', 'Pointeur'] },
  { href: '/procurement', label: 'Charges opérationnelles', icon: Receipt, description: "Gérer les charges variables (ingrédients, transport...)." , roles: ['Manager']},
  { href: '/staff', label: 'Personnel', icon: Users, description: "Gérer la liste des employés.", roles: ['Manager'] },
  { href: '/schedule', label: 'Planning', icon: CalendarDays, description: "Planifier les horaires des employés.", roles: ['Manager']},
  { href: '/reports', label: 'Rapports', icon: LineChart, description: "Visualiser les données financières.", roles: ['Manager'] },
  { href: '/cashflow', label: 'Flux de Trésorerie', icon: BarChart3, description: "Analyser les entrées et sorties d'argent.", roles: ['Manager'] },
  { href: '/payroll', label: 'Paie', icon: Landmark, description: "Gérer la paie et les salaires des employés.", roles: ['Manager'] },
  { href: '/settings', label: 'Paramètres', icon: Settings, description: "Gérer les produits et les points de vente.", roles: ['Manager'] },
];

export default function DashboardPage() {
  const { firestore } = useFirebase();
  const { user } = useUser();

  const userDocRef = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return doc(firestore, 'employees', user.uid);
  }, [firestore, user]);
  const { data: currentUserData } = useDoc<StaffMember>(userDocRef);
  const currentUserRole = currentUserData?.role;

  const productionLogsQuery = useMemoFirebase(() => firestore ? collection(firestore, 'productionLogs') : null, [firestore]);
  const { data: productionData, isLoading: isLoadingProduction } = useCollection<ProductionLog>(productionLogsQuery);

  const distributionLogsQuery = useMemoFirebase(() => firestore ? collection(firestore, 'distributionLogs') : null, [firestore]);
  const { data: distributionData, isLoading: isLoadingDistribution } = useCollection<DistributionLog>(distributionLogsQuery);

  const salesQuery = useMemoFirebase(() => firestore ? collection(firestore, 'orders') : null, [firestore]);
  const { data: salesData, isLoading: isLoadingSales } = useCollection<Sale>(salesQuery);

  const navItems = useMemo(() => {
    if (!currentUserRole) return [];
    return allNavItems.filter(item => item.roles.includes(currentUserRole));
  }, [currentUserRole]);
  
  const stockSummary = useMemo(() => {
    if (!productionData || !distributionData || !salesData) {
      return { totalProduced: 0, totalSold: 0, centralStock: 0 };
    }

    const totalProduced = productionData.reduce((sum, log) => sum + log.quantityForSale, 0);
    
    const totalSold = salesData
      .filter(sale => sale.status === 'Paid')
      .reduce((sum, sale) => sum + sale.items.reduce((itemSum, item) => itemSum + item.quantity, 0), 0);

    const totalDistributedToPOS = distributionData.reduce((sum, log) => sum + log.items.reduce((itemSum, item) => itemSum + item.quantity, 0), 0);
    
    const totalSoldInWholesale = salesData
      .filter(sale => sale.type === 'wholesale' && sale.status === 'Paid')
      .reduce((sum, sale) => sum + sale.items.reduce((itemSum, item) => itemSum + item.quantity, 0), 0);

    const centralStock = totalProduced - totalDistributedToPOS - totalSoldInWholesale;

    return { totalProduced, totalSold, centralStock };
  }, [productionData, distributionData, salesData]);

  const isLoading = isLoadingProduction || isLoadingDistribution || isLoadingSales;


  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="text-4xl font-headline font-bold tracking-tight text-foreground">Gestionnaire de Pâtisserie WAMAS</h1>
        <p className="text-muted-foreground mt-2">Bienvenue ! Sélectionnez une section pour commencer.</p>
      </div>

       <Collapsible className="space-y-2 md:hidden">
        <CollapsibleTrigger asChild>
            <Button variant="outline" className="w-full">
                Afficher les statistiques
                <ChevronDown className="ml-2 h-4 w-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
            </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
             <div className="grid gap-4 pt-2">
                <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Production Totale (Vendable)</CardTitle>
                    <Package className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    {isLoading ? <div className="h-8 w-1/2 bg-muted rounded animate-pulse"></div> : <div className="text-2xl font-bold">{stockSummary.totalProduced} Unités</div>}
                    <p className="text-xs text-muted-foreground">Total des articles produits prêts à la vente.</p>
                </CardContent>
                </Card>
                <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Ventes Totales</CardTitle>
                    <ShoppingCart className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    {isLoading ? <div className="h-8 w-1/2 bg-muted rounded animate-pulse"></div> : <div className="text-2xl font-bold">{stockSummary.totalSold} Unités</div>}
                    <p className="text-xs text-muted-foreground">Total des articles vendus (PdV + Commandes).</p>
                </CardContent>
                </Card>
                <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Stock Central (Pour Commandes)</CardTitle>
                    <Warehouse className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    {isLoading ? <div className="h-8 w-1/2 bg-muted rounded animate-pulse"></div> : <div className="text-2xl font-bold">{stockSummary.centralStock} Unités</div>}
                    <p className="text-xs text-muted-foreground">Stock disponible pour les commandes directes.</p>
                </CardContent>
                </Card>
            </div>
        </CollapsibleContent>
       </Collapsible>


       <div className="hidden md:grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Production Totale (Vendable)</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? <div className="h-8 w-1/2 bg-muted rounded animate-pulse"></div> : <div className="text-2xl font-bold">{stockSummary.totalProduced} Unités</div>}
            <p className="text-xs text-muted-foreground">Total des articles produits prêts à la vente.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Ventes Totales</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
             {isLoading ? <div className="h-8 w-1/2 bg-muted rounded animate-pulse"></div> : <div className="text-2xl font-bold">{stockSummary.totalSold} Unités</div>}
            <p className="text-xs text-muted-foreground">Total des articles vendus (PdV + Commandes).</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Stock Central (Pour Commandes)</CardTitle>
            <Warehouse className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
             {isLoading ? <div className="h-8 w-1/2 bg-muted rounded animate-pulse"></div> : <div className="text-2xl font-bold">{stockSummary.centralStock} Unités</div>}
            <p className="text-xs text-muted-foreground">Stock disponible pour les commandes directes.</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {navItems.map((item) => (
          <Link href={item.href} key={item.href}>
            <Card className="bg-card hover:bg-card/90 border-border hover:border-primary transition-all duration-300 transform hover:-translate-y-1 shadow-lg h-full">
              <CardHeader className="flex flex-col items-center text-center p-4">
                <item.icon className="h-8 w-8 text-primary mb-2" />
                <CardTitle className="font-headline text-base text-card-foreground">{item.label}</CardTitle>
                <CardDescription className="mt-1 text-center text-xs text-muted-foreground">{item.description}</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
