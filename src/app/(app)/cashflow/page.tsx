'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, ArrowUpCircle, ArrowDownCircle, DollarSign, X, Calendar as CalendarIcon } from "lucide-react";
import Link from "next/link";
import { format, startOfWeek, endOfWeek } from "date-fns";
import { fr } from "date-fns/locale";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useFirebase, useCollection, useMemoFirebase } from "@/firebase";
import { collection, query } from "firebase/firestore";
import type { Sale, Expense, PayrollTransaction, AccountTransfer } from "@/lib/types";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { useUserPermissions } from '@/lib/permissions';

type Transaction = {
    date: string;
    type: 'inflow' | 'outflow';
    category: 'Vente' | 'Dépense' | 'Paie' | 'Virement';
    description: string;
    amount: number;
}

export default function CashflowPage() {
    const { firestore } = useFirebase();
    const { userRole } = useUserPermissions();
    const canAccessPage = useMemo(() => ['Manager', 'Responsable PEC', 'RAF'].includes(userRole || ''), [userRole]);
    const isRAF = userRole === 'RAF';
    const canAccessPayroll = useMemo(() => ['Manager', 'Responsable PEC', 'RAF'].includes(userRole || ''), [userRole]);


    const salesQuery = useMemoFirebase(() => {
        if (!firestore || !canAccessPage) return null;
        return query(collection(firestore, 'orders'));
    }, [firestore, canAccessPage]);
    const { data: salesData, isLoading: salesLoading } = useCollection<Sale>(salesQuery);

    const expensesQuery = useMemoFirebase(() => {
        if (!firestore || !canAccessPage) return null;
        return collection(firestore, 'expenses');
    }, [firestore, canAccessPage]);
    const { data: expensesData, isLoading: expensesLoading } = useCollection<Expense>(expensesQuery);
    
    const payrollQuery = useMemoFirebase(() => {
        if (!firestore || !canAccessPayroll) return null;
        return collection(firestore, 'payrollTransactions');
    }, [firestore, canAccessPayroll]);
    const { data: payrollData, isLoading: payrollLoading } = useCollection<PayrollTransaction>(payrollQuery);
    
    const transfersQuery = useMemoFirebase(() => {
        // RAF should not see transfers at all
        if (!firestore || !['Manager', 'Responsable PEC'].includes(userRole || '') || isRAF) return null;
        return collection(firestore, 'accountTransfers');
    }, [firestore, userRole, isRAF]);
    const { data: transfersData, isLoading: transfersLoading } = useCollection<AccountTransfer>(transfersQuery);

    const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
    const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
    const [filterDate, setFilterDate] = useState<Date | undefined>();

    const allTransactions = useMemo((): Transaction[] => {
        const transactions: Transaction[] = [];

        // Sales are assumed to go into 'Caisse'
        if (canAccessPage) {
            salesData?.forEach(sale => {
                if (sale.status === 'Paid') {
                    transactions.push({
                        date: sale.date,
                        type: 'inflow',
                        category: 'Vente',
                        description: sale.customerName ? `Vente - ${sale.customerName}` : sale.pointOfSaleName ? `Vente PdV - ${sale.pointOfSaleName}` : 'Vente',
                        amount: sale.total,
                    });
                }
            });
        }

        // Only include expenses paid from 'Caisse'
        if (canAccessPage) {
            expensesData?.forEach(expense => {
                if (expense.account === 'Caisse') {
                    transactions.push({
                        date: expense.date,
                        type: 'outflow',
                        category: 'Dépense',
                        description: `${expense.category} - ${expense.description}`,
                        amount: expense.amount,
                    });
                }
            });
        }
        
        // Only include payroll paid from 'Caisse'
        if(canAccessPayroll) {
            payrollData?.forEach(payroll => {
                if (payroll.account === 'Caisse') {
                    transactions.push({
                        date: payroll.date,
                        type: 'outflow',
                        category: 'Paie',
                        description: `Paie - ${payroll.staffName}`,
                        amount: payroll.amount,
                    });
                }
            });
        }


        // Transfers to or from 'Caisse' - RAF is excluded from this logic via the query.
        if (userRole !== 'RAF') {
            transfersData?.forEach(transfer => {
                if (transfer.toAccount === 'Caisse') {
                    transactions.push({
                        date: transfer.date,
                        type: 'inflow',
                        category: 'Virement',
                        description: `Virement depuis ${transfer.fromAccount}`,
                        amount: transfer.amount,
                    });
                }
                if (transfer.fromAccount === 'Caisse') {
                     transactions.push({
                        date: transfer.date,
                        type: 'outflow',
                        category: 'Virement',
                        description: `Virement vers ${transfer.toAccount}`,
                        amount: transfer.amount,
                    });
                }
            });
        }
        

        return transactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [salesData, expensesData, payrollData, transfersData, canAccessPage, canAccessPayroll, userRole]);
    
    const years = useMemo(() => {
        if (!allTransactions || allTransactions.length === 0) return [new Date().getFullYear()];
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
            if (filterDate) {
                return txDate.toDateString() === filterDate.toDateString();
            }
            return txDate.getMonth() === selectedMonth && txDate.getFullYear() === selectedYear;
        });
    }, [allTransactions, selectedMonth, selectedYear, filterDate]);

    const { inflows, outflows, netFlow } = useMemo(() => {
        let inflows = 0;
        let outflows = 0;
        
        filteredTransactions.forEach(tx => {
            if (tx.type === 'inflow') {
                inflows += tx.amount;
            } else {
                outflows += tx.amount;
            }
        });
        
        return { inflows, outflows, netFlow: inflows - outflows };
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
                    <h1 className="text-3xl font-headline font-bold tracking-tight">Flux de Trésorerie (Caisse)</h1>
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
                    <CardTitle className="font-headline">
                        Historique des Transactions pour {
                            filterDate 
                            ? `le ${format(filterDate, "dd MMMM yyyy", { locale: fr })}`
                            : `${months.find(m => m.value === selectedMonth)?.label} ${selectedYear}`
                        }
                    </CardTitle>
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
                            ) : filteredTransactions.map((tx, index) => (
                                <TableRow key={index}>
                                    <TableCell>{format(new Date(tx.date), 'dd/MM/yyyy', {locale: fr})}</TableCell>
                                    <TableCell>
                                        <Badge
                                            variant={tx.type === 'inflow' ? 'default' : 'destructive'}
                                            className={cn(
                                                'bg-opacity-20 border-opacity-40',
                                                tx.type === 'inflow' && 'bg-orange-500/20 text-orange-500 border-orange-500/40',
                                                tx.type === 'outflow' && 'bg-red-500/20 text-red-500 border-red-500/40'
                                            )}
                                        >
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
                            {!isLoading && filteredTransactions.length === 0 && (
                                <TableRow><TableCell colSpan={5} className="text-center h-24">Aucune transaction pour la période sélectionnée.</TableCell></TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
