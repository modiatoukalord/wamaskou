'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, ArrowUpCircle, ArrowDownCircle, DollarSign, BookOpen, Calendar as CalendarIcon, X } from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useFirebase, useCollection, useMemoFirebase } from "@/firebase";
import { collection, query } from "firebase/firestore";
import type { Sale, Expense, PayrollTransaction, AccountTransfer, AccountType } from "@/lib/types";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { useUserPermissions } from '@/lib/permissions';

type Transaction = {
    date: string;
    type: 'Entrée' | 'Sortie' | 'Virement';
    category: 'Vente' | 'Dépense' | 'Paie' | 'Virement interne';
    description: string;
    amount: number;
    account: AccountType | 'Multiple';
}

export default function JournalPage() {
    const { firestore } = useFirebase();
    const { userRole } = useUserPermissions();
    const canAccessSales = useMemo(() => ['Manager', 'Responsable PEC', 'RAF'].includes(userRole || ''), [userRole]);

    const salesQuery = useMemoFirebase(() => {
        if (!firestore || !canAccessSales) return null;
        return query(collection(firestore, 'orders'));
    }, [firestore, canAccessSales]);
    const { data: salesData, isLoading: salesLoading } = useCollection<Sale>(salesQuery);

    const expensesQuery = useMemoFirebase(() => firestore ? collection(firestore, 'expenses') : null, [firestore]);
    const { data: expensesData, isLoading: expensesLoading } = useCollection<Expense>(expensesQuery);
    
    const payrollQuery = useMemoFirebase(() => firestore ? collection(firestore, 'payrollTransactions') : null, [firestore]);
    const { data: payrollData, isLoading: payrollLoading } = useCollection<PayrollTransaction>(payrollQuery);
    
    const transfersQuery = useMemoFirebase(() => firestore ? collection(firestore, 'accountTransfers') : null, [firestore]);
    const { data: transfersData, isLoading: transfersLoading } = useCollection<AccountTransfer>(transfersQuery);

    const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
    const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
    const [filterDate, setFilterDate] = useState<Date | undefined>();
    const [filterAccount, setFilterAccount] = useState<AccountType | 'all'>('all');

    const allTransactions = useMemo((): Transaction[] => {
        const transactions: Transaction[] = [];

        if (canAccessSales) {
            salesData?.forEach(sale => {
                if (sale.status === 'Paid') {
                    transactions.push({
                        date: sale.date,
                        type: 'Entrée',
                        category: 'Vente',
                        description: sale.customerName ? `Vente - ${sale.customerName}` : sale.pointOfSaleName ? `Vente PdV - ${sale.pointOfSaleName}` : 'Vente',
                        amount: sale.total,
                        account: 'Caisse', // Assumption: sales go to Caisse
                    });
                }
            });
        }

        expensesData?.forEach(expense => {
            transactions.push({
                date: expense.date,
                type: 'Sortie',
                category: 'Dépense',
                description: `${expense.category} - ${expense.description}`,
                amount: expense.amount,
                account: expense.account,
            });
        });
        
        payrollData?.forEach(payroll => {
            transactions.push({
                date: payroll.date,
                type: 'Sortie',
                category: 'Paie',
                description: `Paiement - ${payroll.staffName}`,
                amount: payroll.amount,
                account: payroll.account,
            });
        });

        transfersData?.forEach(transfer => {
             transactions.push({
                date: transfer.date,
                type: 'Virement',
                category: 'Virement interne',
                description: `Virement de ${transfer.fromAccount} à ${transfer.toAccount}`,
                amount: transfer.amount,
                account: 'Multiple',
            });
        });

        return transactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [salesData, expensesData, payrollData, transfersData, canAccessSales]);
    
    const years = useMemo(() => {
        if (!allTransactions) return [new Date().getFullYear()];
        return Array.from(new Set(allTransactions.map(tx => new Date(tx.date).getFullYear()))).sort((a, b) => b - a);
    }, [allTransactions]);

    const months = [
        { value: 0, label: "Janvier" }, { value: 1, label: "Février" }, { value: 2, label: "Mars" },
        { value: 3, label: "Avril" }, { value: 4, label: "Mai" }, { value: 5, label: "Juin" },
        { value: 6, label: "Juillet" }, { value: 7, label: "Août" }, { value: 8, label: "Septembre" },
        { value: 9, label: "Octobre" }, { value: 10, label: "Novembre" }, { value: 11, label: "Décembre" },
    ];
    
    const filteredTransactions = useMemo(() => {
        return allTransactions.filter(tx => {
            const txDate = new Date(tx.date);
            const matchesDate = filterDate
                ? txDate.toDateString() === filterDate.toDateString()
                : txDate.getMonth() === selectedMonth && txDate.getFullYear() === selectedYear;

            if (!matchesDate) return false;

            if (filterAccount === 'all') return true;
            
            if (tx.category === 'Virement interne') {
                const transfer = transfersData?.find(t => t.date === tx.date && t.amount === tx.amount);
                return transfer?.fromAccount === filterAccount || transfer?.toAccount === filterAccount;
            }

            return tx.account === filterAccount;
        });
    }, [allTransactions, selectedMonth, selectedYear, filterDate, filterAccount, transfersData]);

    const { inflows, outflows } = useMemo(() => {
        let inflows = 0;
        let outflows = 0;
        
        filteredTransactions.forEach(tx => {
            if (tx.type === 'Entrée') {
                inflows += tx.amount;
            } else if (tx.type === 'Sortie') {
                outflows += tx.amount;
            }
        });
        
        return { inflows, outflows };
    }, [filteredTransactions]);

    const isLoading = salesLoading || expensesLoading || payrollLoading || transfersLoading;

    return (
        <div className="space-y-6">
             <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <Button asChild variant="outline" size="icon">
                        <Link href="/">
                            <ArrowLeft className="h-4 w-4" />
                            <span className="sr-only">Retour</span>
                        </Link>
                    </Button>
                    <h1 className="text-3xl font-headline font-bold tracking-tight">Journal des Transactions</h1>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                    <Select value={String(selectedMonth)} onValueChange={(value) => setSelectedMonth(Number(value))} disabled={!!filterDate}>
                        <SelectTrigger className="w-full sm:w-[150px]">
                            <SelectValue placeholder="Mois" />
                        </SelectTrigger>
                        <SelectContent>
                            {months.map(month => (
                                <SelectItem key={month.value} value={String(month.value)}>{month.label}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                     <Select value={String(selectedYear)} onValueChange={(value) => setSelectedYear(Number(value))} disabled={!!filterDate}>
                        <SelectTrigger className="w-full sm:w-[100px]">
                            <SelectValue placeholder="Année" />
                        </SelectTrigger>
                        <SelectContent>
                            {years.map(year => (
                                <SelectItem key={year} value={String(year)}>{year}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Popover>
                        <PopoverTrigger asChild>
                        <Button
                            variant={"outline"}
                            className={cn(
                            "w-full justify-start text-left font-normal md:w-[240px]",
                            !filterDate && "text-muted-foreground"
                            )}
                        >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {filterDate ? format(filterDate, "PPP", { locale: fr }) : <span>Choisir une date</span>}
                        </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                        <Calendar
                            mode="single"
                            selected={filterDate}
                            onSelect={setFilterDate}
                            initialFocus
                            locale={fr}
                        />
                        </PopoverContent>
                    </Popover>
                     {filterDate && (
                        <Button variant="ghost" size="icon" onClick={() => setFilterDate(undefined)}>
                            <X className="h-4 w-4" />
                        </Button>
                    )}
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Total Entrées</CardTitle>
                        <ArrowUpCircle className="h-4 w-4 text-green-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-green-600">{inflows.toLocaleString('fr-FR')} Fcfa</div>
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Total Sorties</CardTitle>
                        <ArrowDownCircle className="h-4 w-4 text-destructive" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-destructive">{outflows.toLocaleString('fr-FR')} Fcfa</div>
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Flux Net</CardTitle>
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className={`text-2xl font-bold ${inflows - outflows >= 0 ? 'text-primary' : 'text-destructive'}`}>{ (inflows - outflows).toLocaleString('fr-FR')} Fcfa</div>
                    </CardContent>
                </Card>
            </div>

             <Card>
                <CardHeader>
                    <div className="flex justify-between items-center">
                        <CardTitle className="font-headline">
                            Historique pour {
                                filterDate 
                                ? `le ${format(filterDate, "dd MMMM yyyy", { locale: fr })}`
                                : `${months.find(m => m.value === selectedMonth)?.label} ${selectedYear}`
                            }
                        </CardTitle>
                        <Select value={filterAccount} onValueChange={(value: any) => setFilterAccount(value)}>
                            <SelectTrigger className="w-[180px]">
                                <SelectValue placeholder="Filtrer par compte" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Tous les comptes</SelectItem>
                                <SelectItem value="Caisse">Caisse</SelectItem>
                                <SelectItem value="Banque">Banque</SelectItem>
                                <SelectItem value="Espèce">Espèce</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Date</TableHead>
                                <TableHead>Type</TableHead>
                                <TableHead>Catégorie</TableHead>
                                <TableHead>Description</TableHead>
                                <TableHead>Compte</TableHead>
                                <TableHead className="text-right">Montant</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                             {isLoading ? (
                                <TableRow><TableCell colSpan={6} className="text-center">Chargement...</TableCell></TableRow>
                            ) : filteredTransactions.map((tx, index) => (
                                <TableRow key={index}>
                                    <TableCell>{format(new Date(tx.date), 'dd/MM/yyyy', {locale: fr})}</TableCell>
                                    <TableCell>
                                    <Badge
                                        variant={tx.type === 'Entrée' ? 'default' : tx.type === 'Sortie' ? 'destructive' : 'secondary'}
                                        className={cn(
                                            'bg-opacity-20 border-opacity-40',
                                            tx.type === 'Entrée' && 'bg-orange-500/20 text-orange-500 border-orange-500/40',
                                            tx.type === 'Sortie' && 'bg-red-500/20 text-red-500 border-red-500/40',
                                            tx.type === 'Virement' && 'bg-blue-500/20 text-blue-500 border-blue-500/40'
                                        )}
                                    >
                                        {tx.type}
                                    </Badge>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant="outline">{tx.category}</Badge>
                                    </TableCell>
                                    <TableCell className="text-muted-foreground">{tx.description}</TableCell>
                                    <TableCell>
                                        {tx.account !== 'Multiple' && <Badge variant="secondary">{tx.account}</Badge>}
                                    </TableCell>
                                    <TableCell className={`text-right font-medium ${tx.type === 'Entrée' ? 'text-green-600' : tx.type === 'Sortie' ? 'text-destructive' : ''}`}>
                                        {tx.type === 'Entrée' ? '+' : tx.type === 'Sortie' ? '-' : ''} {tx.amount.toLocaleString('fr-FR')} Fcfa
                                    </TableCell>
                                </TableRow>
                            ))}
                            {!isLoading && filteredTransactions.length === 0 && (
                                <TableRow><TableCell colSpan={6} className="text-center h-24">Aucune transaction pour la période sélectionnée.</TableCell></TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
