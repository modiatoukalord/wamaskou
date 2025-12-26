
'use client';

import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Archive, Users, LineChart, Store, Settings, BarChart3, Receipt, Truck, ClipboardList, CalendarDays, Landmark, Package, ShoppingCart, Warehouse, BookOpen, ChevronDown, ArrowRightLeft } from "lucide-react";
import React, { useMemo, useState } from 'react';
import { useFirebase, useCollection, useMemoFirebase, useUser } from "@/firebase";
import { collection, doc } from "firebase/firestore";
import type { ProductionLog, DistributionLog, Sale, StaffMember } from "@/lib/types";
import { useDoc } from '@/firebase';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useUserPermissions } from '@/lib/permissions';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { isWithinInterval, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, parseISO } from 'date-fns';


const allNavItems = [
  { href: '/pos', label: 'Points de Vente', icon: Store, description: "Analyser la performance de chaque boutique." },
  { href: '/inventory', label: 'Inventaire', icon: Archive, description: "Gérer les ingrédients et les produits finis." },
  { href: '/production', label: 'Production', icon: ClipboardList, description: "Suivre la production journalière et les pertes." },
  { href: '/distribution', label: 'Distribution', icon: Truck, description: "Répartir la production entre les points de vente." },
  { href: '/procurement', label: 'Charges opérationnelles', icon: Receipt, description: "Gérer les charges variables (ingrédients, transport...)." },
  { href: '/staff', label: 'Personnel', icon: Users, description: "Gérer la liste des employés." },
  { href: '/schedule', label: 'Planning', icon: CalendarDays, description: "Planifier les horaires des employés."},
  { href: '/reports', label: 'Rapports', icon: LineChart, description: "Visualiser les données financières." },
  { href: '/cashflow', label: 'Flux de Trésorerie', icon: BarChart3, description: "Analyser les entrées et sorties d'argent." },
  { href: '/payroll', label: 'Paie', icon: Landmark, description: "Gérer la paie et les salaires des employés." },
  { href: '/transfers', label: 'Virements de Compte', icon: ArrowRightLeft, description: "Suivre les mouvements de fonds internes." },
  { href: '/journal', label: 'Journal', icon: BookOpen, description: "Consulter le grand livre de toutes les transactions." },
  { href: '/settings', label: 'Paramètres', icon: Settings, description: "Gérer les produits et les points de vente." },
];

export default function DashboardPage() {
  const { firestore } = useFirebase();
  const { user } = useUser();
  const { userRole, allowedRoutes, isLoading: isLoadingPermissions } = useUserPermissions();
  const [period, setPeriod] = useState<'day' | 'week' | 'month' | 'all'>('day');
  const canAccessSales = useMemo(() => ['Manager', 'Responsable PEC', 'RAF'].includes(userRole || ''), [userRole]);


  const productionLogsQuery = useMemoFirebase(() => firestore ? collection(firestore, 'productionLogs') : null, [firestore]);
  const { data: productionData, isLoading: isLoadingProduction } = useCollection<ProductionLog>(productionLogsQuery);

  const distributionLogsQuery = useMemoFirebase(() => firestore ? collection(firestore, 'distributionLogs') : null, [firestore]);
  const { data: distributionData, isLoading: isLoadingDistribution } = useCollection<DistributionLog>(distributionLogsQuery);

  const salesQuery = useMemoFirebase(() => {
    if (!firestore || !canAccessSales) return null;
    return collection(firestore, 'orders');
  }, [firestore, canAccessSales]);
  const { data: salesData, isLoading: isLoadingSales } = useCollection<Sale>(salesQuery);

  const navItems = useMemo(() => {
    if (isLoadingPermissions) return [];
    // Always include the homepage
    const dashboardRoute = new Set(['/']);
    const permittedRoutes = new Set([...allowedRoutes, ...dashboardRoute]);
    return allNavItems.filter(item => permittedRoutes.has(item.href));
  }, [allowedRoutes, isLoadingPermissions]);
  
  const stockSummary = useMemo(() => {
    if (!productionData || !distributionData || (canAccessSales && !salesData)) {
      return { totalProduced: 0, totalSold: 0, centralStock: 0 };
    }

    const now = new Date();
    let interval;
    switch (period) {
        case 'day':
            interval = { start: startOfDay(now), end: endOfDay(now) };
            break;
        case 'week':
            interval = { start: startOfWeek(now, { weekStartsOn: 1 }), end: endOfWeek(now, { weekStartsOn: 1 }) };
            break;
        case 'month':
            interval = { start: startOfMonth(now), end: endOfMonth(now) };
            break;
        case 'all':
        default:
            interval = null; // No filtering
            break;
    }

    const filterByInterval = <T extends { date: string }>(data: T[]): T[] => {
        if (!interval) return data;
        return data.filter(item => isWithinInterval(parseISO(item.date), interval!));
    };

    const periodProduction = filterByInterval(productionData);
    const periodDistribution = filterByInterval(distributionData);
    const periodSales = salesData ? filterByInterval(salesData) : [];


    const totalProduced = periodProduction.reduce((sum, log) => sum + log.quantityForSale, 0);
    
    const totalSold = periodSales
      .filter(sale => sale.status === 'Paid')
      .reduce((sum, sale) => sum + sale.items.reduce((itemSum, item) => itemSum + item.quantity, 0), 0);
    
    // For central stock, we need to consider the all-time data to get an accurate current stock
    const allTimeProduced = productionData.reduce((sum, log) => sum + log.quantityForSale, 0);
    const allTimeDistributedToPOS = distributionData.reduce((sum, log) => sum + log.items.reduce((itemSum, item) => itemSum + item.quantity, 0), 0);
    const allTimeSoldInWholesale = (salesData || [])
      .filter(sale => sale.type === 'wholesale' && sale.status === 'Paid')
      .reduce((sum, sale) => sum + sale.items.reduce((itemSum, item) => itemSum + item.quantity, 0), 0);

    const centralStock = allTimeProduced - allTimeDistributedToPOS - allTimeSoldInWholesale;

    return { totalProduced, totalSold, centralStock };
  }, [period, productionData, distributionData, salesData, canAccessSales]);

  const isLoading = isLoadingProduction || isLoadingDistribution || (canAccessSales && isLoadingSales) || isLoadingPermissions;


  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="text-4xl font-headline font-bold tracking-tight text-foreground">Gestionnaire de Pâtisserie WAMAS</h1>
        <p className="text-muted-foreground mt-2">Bienvenue ! Sélectionnez une section pour commencer.</p>
      </div>

        <div className="flex justify-center">
            <Tabs defaultValue="day" onValueChange={(value) => setPeriod(value as any)}>
                <TabsList>
                    <TabsTrigger value="day">Aujourd'hui</TabsTrigger>
                    <TabsTrigger value="week">Semaine</TabsTrigger>
                    <TabsTrigger value="month">Mois</TabsTrigger>
                    <TabsTrigger value="all">Total</TabsTrigger>
                </TabsList>
            </Tabs>
        </div>


       <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Production (Vendable)</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? <div className="h-8 w-1/2 bg-muted rounded animate-pulse"></div> : <div className="text-2xl font-bold">{stockSummary.totalProduced} Unités</div>}
            <p className="text-xs text-muted-foreground">Articles produits prêts à la vente pour la période.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Ventes</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
             {isLoading || !canAccessSales ? <div className="h-8 w-1/2 bg-muted rounded animate-pulse"></div> : <div className="text-2xl font-bold">{stockSummary.totalSold} Unités</div>}
            <p className="text-xs text-muted-foreground">{canAccessSales ? "Articles vendus (PdV + Commandes) pour la période." : "Données non disponibles."}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Stock Central Actuel</CardTitle>
            <Warehouse className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
             {isLoading ? <div className="h-8 w-1/2 bg-muted rounded animate-pulse"></div> : <div className="text-2xl font-bold">{stockSummary.centralStock} Unités</div>}
            <p className="text-xs text-muted-foreground">Stock total disponible pour les commandes.</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {isLoadingPermissions ? (
          Array.from({ length: 8 }).map((_, index) => (
            <Card key={index} className="h-[124px] animate-pulse bg-muted"></Card>
          ))
        ) : navItems.map((item) => (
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
