'use client';

import Link from 'next/link';
import React, { useState, useMemo, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, BarChart2, LineChartIcon } from 'lucide-react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { format, getWeek, getYear, getMonth, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useFirebase, useCollection, useMemoFirebase } from "@/firebase";
import { collection, query, where } from "firebase/firestore";
import type { Sale, Expense, DistributionLog, PointOfSale, ProductionLog, Product } from "@/lib/types";


type Period = 'day' | 'week' | 'month' | 'year';
type ChartType = 'bar' | 'line';


export default function ReportsPage() {
    const { firestore } = useFirebase();

    // Firestore data hooks
    const salesQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'orders'), where('status', '==', 'Paid')) : null, [firestore]);
    const { data: salesData, isLoading: salesLoading } = useCollection<Sale>(salesQuery);

    const expensesQuery = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'expenses'));
    }, [firestore]);
    const { data: expensesData, isLoading: expensesLoading } = useCollection<Expense>(expensesQuery);
    
    const distributionQuery = useMemoFirebase(() => firestore ? collection(firestore, 'distributionLogs') : null, [firestore]);
    const { data: distributionData, isLoading: distLoading } = useCollection<DistributionLog>(distributionQuery);

    const posQuery = useMemoFirebase(() => firestore ? collection(firestore, 'pointsOfSale') : null, [firestore]);
    const { data: pointsOfSaleData, isLoading: posLoading } = useCollection<PointOfSale>(posQuery);
    
    const productionLogsQuery = useMemoFirebase(() => firestore ? collection(firestore, 'productionLogs') : null, [firestore]);
    const { data: productionData, isLoading: productionLoading } = useCollection<ProductionLog>(productionLogsQuery);

    const productsQuery = useMemoFirebase(() => firestore ? collection(firestore, 'products') : null, [firestore]);
    const { data: productsData, isLoading: productsLoading } = useCollection<Product>(productsQuery);

    const productsMap = useMemo(() => {
        if (!productsData) return new Map<string, Product>();
        return new Map(productsData.map(p => [p.name, p]));
    }, [productsData]);


    const [period, setPeriod] = useState<Period>('month');
    const [chartType, setChartType] = useState<ChartType>('bar');
    const [prodChartType, setProdChartType] = useState<ChartType>('line');
    
    const getPeriodKey = (date: Date): string => {
        switch (period) {
            case 'day':
                return format(date, 'yyyy-MM-dd');
            case 'week':
                return `${getYear(date)}-W${getWeek(date, { locale: fr })}`;
            case 'month':
                return format(date, 'yyyy-MM', { locale: fr });
            case 'year':
                return getYear(date).toString();
            default:
                return format(date, 'yyyy-MM', { locale: fr });
        }
    };
    
    const getLabel = (key: string): string => {
         switch (period) {
            case 'day':
                return format(parseISO(key), 'd MMM', { locale: fr });
            case 'week':
                return `Sem. ${key.split('-W')[1]}`;
            case 'month':
                 const [monthYear, monthNum] = key.split('-');
                 return format(new Date(parseInt(monthYear), parseInt(monthNum) -1), 'MMM yyyy', { locale: fr });
            case 'year':
                return key;
            default:
                return key;
        }
    }
        
    const financialChartData = useMemo(() => {
        const financials: Record<string, { name: string; revenus: number; depenses: number }> = {};
        if (!salesData || !expensesData) return [];

        salesData.forEach(sale => {
            if (sale.status === 'Paid') {
                const date = new Date(sale.date);
                const key = getPeriodKey(date);
                if (!financials[key]) {
                    financials[key] = { name: getLabel(key), revenus: 0, depenses: 0 };
                }
                financials[key].revenus += sale.total;
            }
        });

        expensesData.forEach(expense => {
            const date = new Date(expense.date);
            const key = getPeriodKey(date);
            if (!financials[key]) {
                financials[key] = { name: getLabel(key), revenus: 0, depenses: 0 };
            }
            financials[key].depenses += expense.amount;
        });

        return Object.values(financials).sort((a, b) => a.name.localeCompare(b.name, fr.code));
    }, [period, salesData, expensesData]);


    const productionSalesChartData = useMemo(() => {
        const data: Record<string, { name: string, valeurProduite: number, revenusVentes: number }> = {};
        if (!productionData || !salesData || productsMap.size === 0) return [];

        productionData.forEach(log => {
            const date = new Date(log.date);
            const key = getPeriodKey(date);
            if (!data[key]) {
                data[key] = { name: getLabel(key), valeurProduite: 0, revenusVentes: 0 };
            }
            const product = productsMap.get(log.productName);
            const price = product ? product.price : 0;
            data[key].valeurProduite += log.quantityProduced * price;
        });
        
        salesData.forEach(sale => {
             if (sale.status === 'Paid') {
                const date = new Date(sale.date);
                const key = getPeriodKey(date);
                if (!data[key]) {
                    data[key] = { name: getLabel(key), valeurProduite: 0, revenusVentes: 0 };
                }
                data[key].revenusVentes += sale.total;
             }
        });

        return Object.values(data).sort((a, b) => a.name.localeCompare(b.name, fr.code));

    }, [period, productionData, salesData, productsMap]);


    const inventoryFlowData = useMemo(() => {
        if (!pointsOfSaleData || !distributionData || !salesData) return [];
        return pointsOfSaleData.map(pos => {
            const totalDistributed = distributionData
                .filter(dist => dist.pointOfSaleId === pos.id)
                .reduce((sum, dist) => sum + dist.items.reduce((itemSum, item) => itemSum + item.quantity, 0), 0);

            const totalSold = salesData
                .filter(sale => sale.pointOfSaleId === pos.id && sale.type === 'pos')
                .reduce((sum, sale) => sum + sale.items.reduce((itemSum, item) => itemSum + item.quantity, 0), 0);

            return {
                name: pos.name,
                distribue: totalDistributed,
                vendu: totalSold,
                invendu: totalDistributed - totalSold
            };
        });
    }, [pointsOfSaleData, distributionData, salesData]);


    const ChartTooltipContent = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
          return (
            <div className="bg-background/80 backdrop-blur-sm p-3 border border-border rounded-lg shadow-lg">
              <p className="label font-bold text-foreground">{label}</p>
              {payload.map((pld: any, index: number) => (
                  <p key={index} style={{ color: pld.fill || pld.stroke }}>{`${pld.name}: ${pld.value.toLocaleString('fr-FR')} Fcfa`}</p>
              ))}
            </div>
          );
        }
      
        return null;
      };
      
    const isLoading = salesLoading || expensesLoading || distLoading || posLoading || productionLoading || productsLoading;

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Button asChild variant="outline" size="icon" className="bg-white/80">
                        <Link href="/">
                            <ArrowLeft className="h-4 w-4" />
                            <span className="sr-only">Retour</span>
                        </Link>
                    </Button>
                    <h1 className="text-3xl font-headline font-bold tracking-tight text-stone-800">Rapports</h1>
                </div>
            </div>

            <Card className="col-span-1 lg:col-span-2 bg-white/80 backdrop-blur-sm">
                <CardHeader>
                    <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                        <div>
                            <CardTitle className="font-headline text-stone-800">Aperçu Financier</CardTitle>
                            <CardDescription className="text-stone-600">Revenus vs Dépenses.</CardDescription>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                             <Tabs defaultValue="month" onValueChange={(value) => setPeriod(value as Period)}>
                                <TabsList>
                                    <TabsTrigger value="day">Jour</TabsTrigger>
                                    <TabsTrigger value="week">Semaine</TabsTrigger>
                                    <TabsTrigger value="month">Mois</TabsTrigger>
                                    <TabsTrigger value="year">Année</TabsTrigger>
                                </TabsList>
                            </Tabs>
                            <Tabs defaultValue="bar" onValueChange={(value) => setChartType(value as ChartType)}>
                                <TabsList>
                                    <TabsTrigger value="bar"><BarChart2 className="w-4 h-4"/></TabsTrigger>
                                    <TabsTrigger value="line"><LineChartIcon className="w-4 h-4"/></TabsTrigger>
                                </TabsList>
                            </Tabs>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    {isLoading ? <div className="text-center p-10">Chargement des données...</div> : (
                    <ResponsiveContainer width="100%" height={400}>
                        {chartType === 'bar' ? (
                            <BarChart data={financialChartData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                <XAxis dataKey="name" stroke="hsl(var(--foreground))" fontSize={12} />
                                <YAxis stroke="hsl(var(--foreground))" fontSize={12} tickFormatter={(value) => `${value.toLocaleString('fr-FR')} Fcfa`}/>
                                <Tooltip
                                    content={<ChartTooltipContent />}
                                />
                                <Legend wrapperStyle={{fontSize: "14px"}}/>
                                <Bar dataKey="revenus" fill="hsl(var(--primary))" name="Revenus" radius={[4, 4, 0, 0]} />
                                <Bar dataKey="depenses" fill="hsl(var(--destructive))" name="Dépenses" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        ) : (
                            <LineChart data={financialChartData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                <XAxis dataKey="name" stroke="hsl(var(--foreground))" fontSize={12} />
                                <YAxis stroke="hsl(var(--foreground))" fontSize={12} tickFormatter={(value) => `${value.toLocaleString('fr-FR')} Fcfa`}/>
                                <Tooltip
                                     content={<ChartTooltipContent />}
                                />
                                <Legend wrapperStyle={{fontSize: "14px"}}/>
                                <Line type="monotone" dataKey="revenus" strokeWidth={2} stroke="hsl(var(--primary))" name="Revenus" dot={{ r: 4, fill: "hsl(var(--primary))" }} activeDot={{ r: 6 }}/>
                                <Line type="monotone" dataKey="depenses" strokeWidth={2} stroke="hsl(var(--destructive))" name="Dépenses" dot={{ r: 4, fill: "hsl(var(--destructive))" }} activeDot={{ r: 6 }}/>
                            </LineChart>
                        )}
                    </ResponsiveContainer>
                    )}
                </CardContent>
            </Card>

             <Card className="col-span-1 lg:col-span-2 bg-white/80 backdrop-blur-sm">
                <CardHeader>
                    <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                        <div>
                            <CardTitle className="font-headline text-stone-800">Analyse de la Production vs Ventes</CardTitle>
                            <CardDescription className="text-stone-600">Valeur de la production totale vs revenus des ventes.</CardDescription>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                             <Tabs defaultValue="month" onValueChange={(value) => setPeriod(value as Period)}>
                                <TabsList>
                                    <TabsTrigger value="day">Jour</TabsTrigger>
                                    <TabsTrigger value="week">Semaine</TabsTrigger>
                                    <TabsTrigger value="month">Mois</TabsTrigger>
                                    <TabsTrigger value="year">Année</TabsTrigger>
                                </TabsList>
                            </Tabs>
                            <Tabs defaultValue="line" onValueChange={(value) => setProdChartType(value as ChartType)}>
                                <TabsList>
                                    <TabsTrigger value="bar"><BarChart2 className="w-4 h-4"/></TabsTrigger>
                                    <TabsTrigger value="line"><LineChartIcon className="w-4 h-4"/></TabsTrigger>
                                </TabsList>
                            </Tabs>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    {isLoading ? <div className="text-center p-10">Chargement des données...</div> : (
                    <ResponsiveContainer width="100%" height={400}>
                        {prodChartType === 'bar' ? (
                            <BarChart data={productionSalesChartData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                <XAxis dataKey="name" stroke="hsl(var(--foreground))" fontSize={12} />
                                <YAxis stroke="hsl(var(--foreground))" fontSize={12} tickFormatter={(value) => `${value.toLocaleString('fr-FR')} Fcfa`}/>
                                <Tooltip content={<ChartTooltipContent />} />
                                <Legend wrapperStyle={{fontSize: "14px"}}/>
                                <Bar dataKey="valeurProduite" fill="#8884d8" name="Valeur Produite" radius={[4, 4, 0, 0]} />
                                <Bar dataKey="revenusVentes" fill="hsl(var(--primary))" name="Revenus des Ventes" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        ) : (
                            <LineChart data={productionSalesChartData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                <XAxis dataKey="name" stroke="hsl(var(--foreground))" fontSize={12} />
                                <YAxis stroke="hsl(var(--foreground))" fontSize={12} tickFormatter={(value) => `${value.toLocaleString('fr-FR')} Fcfa`}/>
                                <Tooltip content={<ChartTooltipContent />} />
                                <Legend wrapperStyle={{fontSize: "14px"}}/>
                                <Line type="monotone" dataKey="valeurProduite" strokeWidth={2} stroke="#8884d8" name="Valeur Produite" dot={{ r: 4, fill: "#8884d8" }} activeDot={{ r: 6 }}/>
                                <Line type="monotone" dataKey="revenusVentes" strokeWidth={2} stroke="hsl(var(--primary))" name="Revenus des Ventes" dot={{ r: 4, fill: "hsl(var(--primary))" }} activeDot={{ r: 6 }}/>
                            </LineChart>
                        )}
                    </ResponsiveContainer>
                    )}
                </CardContent>
            </Card>

            <Card className="bg-white/80 backdrop-blur-sm">
                <CardHeader>
                    <CardTitle className="font-headline text-stone-800">Analyse des Flux de Produits par Point de Vente</CardTitle>
                    <CardDescription className="text-stone-600">
                        Comparaison des quantités distribuées, vendues et invendues (historique complet).
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {isLoading ? <div className="text-center p-10">Chargement des données...</div> : (
                    <ResponsiveContainer width="100%" height={400}>
                        <BarChart data={inventoryFlowData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                            <XAxis dataKey="name" stroke="hsl(var(--foreground))" fontSize={12} />
                            <YAxis stroke="hsl(var(--foreground))" fontSize={12} />
                            <Tooltip content={<ChartTooltipContent />} />
                            <Legend wrapperStyle={{fontSize: "14px"}}/>
                            <Bar dataKey="distribue" fill="hsl(var(--secondary))" name="Distribué" radius={[4, 4, 0, 0]} />
                            <Bar dataKey="vendu" fill="hsl(var(--primary))" name="Vendu" radius={[4, 4, 0, 0]} />
                            <Bar dataKey="invendu" fill="hsl(var(--destructive))" name="Invendu" radius={[4, 4, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
