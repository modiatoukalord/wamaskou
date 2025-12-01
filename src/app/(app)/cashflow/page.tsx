'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, ArrowUpCircle, ArrowDownCircle, DollarSign, Banknote, Users } from "lucide-react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFirebase, useCollection, useMemoFirebase, initiateAnonymousSignIn } from "@/firebase";
import { collection, query, where } from "firebase/firestore";
import type { Sale, Expense, PayrollTransaction } from "@/lib/types";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

type Period = 'day' | 'week' | 'month' | 'year';

type Transaction = {
    date: string;
    type: 'inflow' | 'outflow';
    category: 'Vente' | 'Approvisionnement' | 'Paie';
    description: string;
    amount: number;
}

const ChartTooltipContent = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-background/80 backdrop-blur-sm p-3 border border-border rounded-lg shadow-lg">
          <p className="label font-bold text-foreground">{label}</p>
          {payload.map((pld: any, index: number) => (
              <p key={index} style={{ color: pld.fill }}>{`${pld.name}: ${pld.value.toLocaleString()} Fcfa`}</p>
          ))}
        </div>
      );
    }
    return null;
};

export default function CashflowPage() {
    const { firestore, user, auth, isUserLoading } = useFirebase();

    useEffect(() => {
        if (!isUserLoading && !user) {
            initiateAnonymousSignIn(auth);
        }
    }, [isUserLoading, user, auth]);

    // Firestore data hooks
    const salesQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'orders'), where('status', '==', 'Paid')) : null, [firestore]);
    const { data: salesData, isLoading: salesLoading } = useCollection<Sale>(salesQuery);

    const expensesQuery = useMemoFirebase(() => {
        if (!firestore || !user?.uid) return null;
        return query(collection(firestore, 'expenses'), where('ownerId', '==', user.uid));
    }, [firestore, user?.uid]);
    const { data: expensesData, isLoading: expensesLoading } = useCollection<Expense>(expensesQuery);
    
    const payrollQuery = useMemoFirebase(() => firestore ? collection(firestore, 'payrollTransactions') : null, [firestore]);
    const { data: payrollData, isLoading: payrollLoading } = useCollection<PayrollTransaction>(payrollQuery);

    const [period, setPeriod] = useState<Period>('month');

    const allTransactions = useMemo((): Transaction[] => {
        const transactions: Transaction[] = [];

        salesData?.forEach(sale => {
            transactions.push({
                date: sale.date,
                type: 'inflow',
                category: 'Vente',
                description: `Vente #${sale.id.substring(0, 6)} - ${sale.customerName || sale.pointOfSaleName}`,
                amount: sale.total,
            });
        });

        expensesData?.forEach(expense => {
            transactions.push({
                date: expense.date,
                type: 'outflow',
                category: 'Approvisionnement',
                description: expense.description,
                amount: expense.amount,
            });
        });

        payrollData?.forEach(payroll => {
            transactions.push({
                date: payroll.date,
                type: 'outflow',
                category: 'Paie',
                description: `Paiement - ${payroll.staffName}`,
                amount: payroll.amount,
            });
        });

        return transactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [salesData, expensesData, payrollData]);
    
    const { inflows, outflows, netFlow, chartData } = useMemo(() => {
        let inflows = 0;
        let outflows = 0;
        const chartDataMap: Record<string, { name: string; entrees: number; sorties: number }> = {};
        const now = new Date();

        allTransactions.forEach(tx => {
            const txDate = new Date(tx.date);
            let include = false;
            switch (period) {
                case 'day': include = txDate.toDateString() === now.toDateString(); break;
                case 'week': include = txDate >= new Date(now.setDate(now.getDate() - now.getDay())) && txDate <= new Date(now.setDate(now.getDate() - now.getDay() + 6)); break;
                case 'month': include = txDate.getMonth() === now.getMonth() && txDate.getFullYear() === now.getFullYear(); break;
                case 'year': include = txDate.getFullYear() === now.getFullYear(); break;
            }

            if (include) {
                const key = format(txDate, 'yyyy-MM-dd');
                 if (!chartDataMap[key]) {
                    chartDataMap[key] = { name: format(txDate, 'd MMM', { locale: fr }), entrees: 0, sorties: 0 };
                }

                if (tx.type === 'inflow') {
                    inflows += tx.amount;
                    chartDataMap[key].entrees += tx.amount;
                } else {
                    outflows += tx.amount;
                    chartDataMap[key].sorties += tx.amount;
                }
            }
        });
        
        const sortedChartData = Object.values(chartDataMap).sort((a, b) => new Date(a.name).getTime() - new Date(b.name).getTime());

        return { inflows, outflows, netFlow: inflows - outflows, chartData: sortedChartData };
    }, [allTransactions, period]);

    const isLoading = salesLoading || expensesLoading || payrollLoading;

    return (
        <div className="space-y-6">
             <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Button asChild variant="outline" size="icon">
                        <Link href="/">
                            <ArrowLeft className="h-4 w-4" />
                            <span className="sr-only">Retour</span>
                        </Link>
                    </Button>
                    <h1 className="text-3xl font-headline font-bold tracking-tight">Flux de Trésorerie</h1>
                </div>
                 <Tabs defaultValue="month" onValueChange={(value) => setPeriod(value as Period)}>
                    <TabsList>
                        <TabsTrigger value="day">Jour</TabsTrigger>
                        <TabsTrigger value="week">Semaine</TabsTrigger>
                        <TabsTrigger value="month">Mois</TabsTrigger>
                        <TabsTrigger value="year">Année</TabsTrigger>
                    </TabsList>
                </Tabs>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Entrées de fonds</CardTitle>
                        <ArrowUpCircle className="h-4 w-4 text-green-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-green-600">{inflows.toLocaleString('fr-FR')} Fcfa</div>
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Sorties de fonds</CardTitle>
                        <ArrowDownCircle className="h-4 w-4 text-destructive" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-destructive">{outflows.toLocaleString('fr-FR')} Fcfa</div>
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Flux Net de Trésorerie</CardTitle>
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className={`text-2xl font-bold ${netFlow >= 0 ? 'text-primary' : 'text-destructive'}`}>{netFlow.toLocaleString('fr-FR')} Fcfa</div>
                    </CardContent>
                </Card>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="font-headline">Visualisation des Flux</CardTitle>
                </CardHeader>
                <CardContent>
                    {isLoading ? <div className="text-center p-10">Chargement des données...</div> : (
                    <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={chartData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                            <XAxis dataKey="name" stroke="hsl(var(--foreground))" fontSize={12} />
                            <YAxis stroke="hsl(var(--foreground))" fontSize={12} tickFormatter={(value) => `${value.toLocaleString()}`}/>
                            <Tooltip content={<ChartTooltipContent />} />
                            <Legend wrapperStyle={{fontSize: "14px"}}/>
                            <Bar dataKey="entrees" fill="hsl(var(--primary))" name="Entrées" radius={[4, 4, 0, 0]} />
                            <Bar dataKey="sorties" fill="hsl(var(--destructive))" name="Sorties" radius={[4, 4, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                    )}
                </CardContent>
            </Card>

             <Card>
                <CardHeader>
                    <CardTitle className="font-headline">Historique des Transactions</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Date</TableHead>
                                <TableHead>Type</TableHead>
                                <TableHead>Catégorie</TableHead>
                                <TableHead>Description</TableHead>
                                <TableHead className="text-right">Montant</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                             {isLoading ? (
                                <TableRow><TableCell colSpan={5} className="text-center">Chargement...</TableCell></TableRow>
                            ) : allTransactions.map((tx, index) => (
                                <TableRow key={index}>
                                    <TableCell>{format(new Date(tx.date), 'dd/MM/yyyy')}</TableCell>
                                    <TableCell>
                                        <Badge variant={tx.type === 'inflow' ? 'default' : 'destructive'} className="bg-opacity-20 border-opacity-40">
                                            {tx.type === 'inflow' ? 'Entrée' : 'Sortie'}
                                        </Badge>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant="secondary">{tx.category}</Badge>
                                    </TableCell>
                                    <TableCell className="text-muted-foreground">{tx.description}</TableCell>
                                    <TableCell className={`text-right font-medium ${tx.type === 'inflow' ? 'text-green-600' : 'text-destructive'}`}>
                                        {tx.type === 'inflow' ? '+' : '-'} {tx.amount.toLocaleString('fr-FR')} Fcfa
                                    </TableCell>
                                </TableRow>
                            ))}
                            {!isLoading && allTransactions.length === 0 && (
                                <TableRow><TableCell colSpan={5} className="text-center">Aucune transaction pour la période.</TableCell></TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
