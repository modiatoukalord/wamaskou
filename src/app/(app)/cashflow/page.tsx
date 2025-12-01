'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, ArrowUpCircle, ArrowDownCircle, DollarSign, PlusCircle } from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFirebase, useCollection, useMemoFirebase } from "@/firebase";
import { collection, query, where } from "firebase/firestore";
import type { Sale, Expense, PayrollTransaction } from "@/lib/types";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { addDocumentNonBlocking } from '@/firebase/non-blocking-updates';

type Period = 'day' | 'week' | 'month' | 'year';

type Transaction = {
    date: string;
    type: 'inflow' | 'outflow';
    category: 'Vente' | 'Approvisionnement' | 'Paie' | 'Autre';
    description: string;
    amount: number;
}

const initialTransactionState = {
    type: 'outflow' as 'inflow' | 'outflow',
    category: 'Commande' as 'Commande' | 'Vente interne' | 'Autres',
    date: new Date().toISOString().substring(0, 10),
    description: '',
    amount: '',
};


export default function CashflowPage() {
    const { firestore } = useFirebase();

    // Firestore data hooks
    const salesQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'orders'), where('status', '==', 'Paid')) : null, [firestore]);
    const { data: salesData, isLoading: salesLoading } = useCollection<Sale>(salesQuery);

    const expensesQuery = useMemoFirebase(() => firestore ? collection(firestore, 'expenses') : null, [firestore]);
    const { data: expensesData, isLoading: expensesLoading } = useCollection<Expense>(expensesQuery);
    
    const payrollQuery = useMemoFirebase(() => firestore ? collection(firestore, 'payrollTransactions') : null, [firestore]);
    const { data: payrollData, isLoading: payrollLoading } = useCollection<PayrollTransaction>(payrollQuery);

    const [period, setPeriod] = useState<Period>('month');
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [newTransaction, setNewTransaction] = useState(initialTransactionState);

    const allTransactions = useMemo((): Transaction[] => {
        const transactions: Transaction[] = [];

        salesData?.forEach(sale => {
            transactions.push({
                date: sale.date,
                type: 'inflow',
                category: 'Vente',
                description: sale.customerName ? `Vente - ${sale.customerName}` : sale.pointOfSaleName ? `Vente PdV - ${sale.pointOfSaleName}` : 'Vente',
                amount: sale.total,
            });
        });

        expensesData?.forEach(expense => {
            transactions.push({
                date: expense.date,
                type: 'outflow',
                category: expense.category === 'Matières premières' ? 'Approvisionnement' : 'Autre',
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
    
    const { inflows, outflows, netFlow } = useMemo(() => {
        let inflows = 0;
        let outflows = 0;
        const now = new Date();

        allTransactions.forEach(tx => {
            const txDate = new Date(tx.date);
            let include = false;
            switch (period) {
                case 'day': include = txDate.toDateString() === now.toDateString(); break;
                case 'week': 
                    const startOfWeek = new Date(now.setDate(now.getDate() - now.getDay()));
                    const endOfWeek = new Date(now.setDate(now.getDate() - now.getDay() + 6));
                    include = txDate >= startOfWeek && txDate <= endOfWeek;
                    break;
                case 'month': include = txDate.getMonth() === now.getMonth() && txDate.getFullYear() === now.getFullYear(); break;
                case 'year': include = txDate.getFullYear() === now.getFullYear(); break;
            }

            if (include) {
                if (tx.type === 'inflow') {
                    inflows += tx.amount;
                } else {
                    outflows += tx.amount;
                }
            }
        });
        
        return { inflows, outflows, netFlow: inflows - outflows };
    }, [allTransactions, period]);

    const handleSaveTransaction = () => {
        if (!firestore) return;

        const amount = parseFloat(newTransaction.amount);
        if (isNaN(amount) || amount <= 0 || !newTransaction.description) {
            alert("Veuillez saisir une description et un montant valide.");
            return;
        }

        if (newTransaction.type === 'inflow') {
            const saleData: Omit<Sale, 'id'> = {
                date: newTransaction.date,
                total: amount,
                customerName: newTransaction.category === 'Commande' ? newTransaction.description : 'Vente interne',
                status: 'Paid',
                type: newTransaction.category === 'Commande' ? 'wholesale' : 'pos',
                items: [{ name: newTransaction.description, quantity: 1, unitPrice: amount }],
            };
            addDocumentNonBlocking(collection(firestore, 'orders'), saleData);
        } else { // 'outflow'
            const expenseData: Omit<Expense, 'id'> = {
                date: newTransaction.date,
                amount: amount,
                description: newTransaction.description,
                category: 'Autres' as any, // Using 'Autres' for manual outflows
            };
            addDocumentNonBlocking(collection(firestore, 'expenses'), expenseData);
        }

        setIsDialogOpen(false);
        setNewTransaction(initialTransactionState);
    };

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
                <div className="flex items-center gap-4">
                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                        <DialogTrigger asChild>
                            <Button>
                                <PlusCircle className="mr-2 h-4 w-4" />
                                Nouvelle Transaction
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle className="font-headline">Enregistrer une transaction</DialogTitle>
                                <DialogDescription>
                                    Ajoutez une nouvelle entrée ou sortie de fonds manuellement.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="grid gap-4 py-4">
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="type" className="text-right">Type</Label>
                                    <Select 
                                        value={newTransaction.type} 
                                        onValueChange={(value: 'inflow' | 'outflow') => setNewTransaction(p => ({...p, type: value}))}
                                    >
                                        <SelectTrigger className="col-span-3">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="outflow">Sortie</SelectItem>
                                            <SelectItem value="inflow">Entrée</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                {newTransaction.type === 'inflow' && (
                                    <div className="grid grid-cols-4 items-center gap-4">
                                        <Label htmlFor="category" className="text-right">Catégorie</Label>
                                        <Select 
                                            value={newTransaction.category} 
                                            onValueChange={(value: 'Commande' | 'Vente interne' | 'Autres') => setNewTransaction(p => ({...p, category: value}))}
                                        >
                                            <SelectTrigger className="col-span-3">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="Commande">Commande</SelectItem>
                                                <SelectItem value="Vente interne">Vente interne</SelectItem>
                                                <SelectItem value="Autres">Autres</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                )}
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="date" className="text-right">Date</Label>
                                    <Input id="date" type="date" value={newTransaction.date} onChange={e => setNewTransaction(p => ({...p, date: e.target.value}))} className="col-span-3" />
                                </div>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="description" className="text-right">Description</Label>
                                    <Input id="description" value={newTransaction.description} onChange={e => setNewTransaction(p => ({...p, description: e.target.value}))} className="col-span-3" />
                                </div>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="amount" className="text-right">Montant</Label>
                                    <Input id="amount" type="number" value={newTransaction.amount} onChange={e => setNewTransaction(p => ({...p, amount: e.target.value}))} className="col-span-3" />
                                </div>
                            </div>
                            <DialogFooter>
                                <Button onClick={handleSaveTransaction}>Enregistrer</Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                    <Tabs defaultValue="month" onValueChange={(value) => setPeriod(value as Period)}>
                        <TabsList>
                            <TabsTrigger value="day">Jour</TabsTrigger>
                            <TabsTrigger value="week">Semaine</TabsTrigger>
                            <TabsTrigger value="month">Mois</TabsTrigger>
                            <TabsTrigger value="year">Année</TabsTrigger>
                        </TabsList>
                    </Tabs>
                </div>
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
                                    <TableCell>{format(new Date(tx.date), 'dd/MM/yyyy', {locale: fr})}</TableCell>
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
