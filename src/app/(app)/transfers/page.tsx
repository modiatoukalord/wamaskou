
'use client';

import React, { useState, useMemo } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlusCircle, ArrowLeft, ArrowRightLeft, Landmark, Wallet, Coins, Scale, MoreHorizontal, Edit, Trash2 } from "lucide-react";
import Link from "next/link";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { useFirebase, useCollection, useMemoFirebase } from "@/firebase";
import { collection, query, orderBy, where, doc } from "firebase/firestore";
import { addDocumentNonBlocking, deleteDocumentNonBlocking, updateDocumentNonBlocking } from "@/firebase/non-blocking-updates";
import { useToast } from "@/hooks/use-toast";
import type { AccountTransfer, Sale, Expense, PayrollTransaction } from '@/lib/types';
import { useUserPermissions } from '@/lib/permissions';

const accountTypes = ['Caisse', 'Banque', 'Espèce'] as const;
type AccountType = (typeof accountTypes)[number];

export default function TransfersPage() {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const { userRole } = useUserPermissions();
    const isManager = userRole === 'Manager';
    const isReadOnly = !isManager && userRole !== 'RAF';

    // Data hooks
    const transfersQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'accountTransfers'), orderBy('date', 'desc')) : null, [firestore]);
    const { data: transfersData, isLoading: isLoadingTransfers } = useCollection<AccountTransfer>(transfersQuery);

    const salesQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'orders'), where('status', '==', 'Paid')) : null, [firestore]);
    const { data: salesData, isLoading: isLoadingSales } = useCollection<Sale>(salesQuery);

    const expensesQuery = useMemoFirebase(() => firestore ? collection(firestore, 'expenses') : null, [firestore]);
    const { data: expensesData, isLoading: isLoadingExpenses } = useCollection<Expense>(expensesQuery);

    const payrollQuery = useMemoFirebase(() => firestore ? collection(firestore, 'payrollTransactions') : null, [firestore]);
    const { data: payrollData, isLoading: isLoadingPayroll } = useCollection<PayrollTransaction>(payrollQuery);
    

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingTransfer, setEditingTransfer] = useState<AccountTransfer | null>(null);
    
    const initialFormState = {
        date: new Date().toISOString().substring(0, 10),
        fromAccount: '' as AccountType | '',
        toAccount: '' as AccountType | '',
        amount: '',
        description: '',
    };
    const [newTransfer, setNewTransfer] = useState(initialFormState);

    const accountBalances = useMemo(() => {
        const balances: Record<AccountType, number> = { 'Caisse': 0, 'Banque': 0, 'Espèce': 0 };

        // Assume sales go into 'Caisse' by default (this could be enhanced later with an 'account' field on Sales)
        salesData?.forEach(sale => {
            balances['Caisse'] += sale.total;
        });

        // Expenses are deducted from the specified account
        expensesData?.forEach(expense => {
            if (expense.account && balances[expense.account] !== undefined) {
                 balances[expense.account] -= expense.amount;
            } else {
                 balances['Caisse'] -= expense.amount; // Fallback to Caisse if no account
            }
        });
        
        // Payroll is deducted from the specified account
        payrollData?.forEach(payroll => {
            if (payroll.account && balances[payroll.account] !== undefined) {
                balances[payroll.account] -= payroll.amount;
            } else {
                balances['Banque'] -= payroll.amount; // Fallback to Banque
            }
        });

        // Process internal transfers
        transfersData?.forEach(transfer => {
            balances[transfer.fromAccount] -= transfer.amount;
            balances[transfer.toAccount] += transfer.amount;
        });

        return balances;
    }, [salesData, expensesData, payrollData, transfersData]);

    const totalBalance = useMemo(() => {
        return Object.values(accountBalances).reduce((sum, balance) => sum + balance, 0);
    }, [accountBalances]);

    const isLoading = isLoadingTransfers || isLoadingSales || isLoadingExpenses || isLoadingPayroll;

    const handleSaveTransfer = (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!firestore) return;

        const currentTransfer = editingTransfer || newTransfer;
        const { date, fromAccount, toAccount, amount, description } = currentTransfer;
        const numericAmount = parseFloat(amount as string);

        if (!fromAccount || !toAccount || !amount || numericAmount <= 0) {
            toast({ variant: 'destructive', title: "Erreur", description: "Veuillez remplir tous les champs obligatoires." });
            return;
        }
        
        if (fromAccount === toAccount) {
            toast({ variant: 'destructive', title: "Erreur", description: "Les comptes source et destination ne peuvent pas être identiques." });
            return;
        }

        const transferToSave = {
            date,
            fromAccount,
            toAccount,
            amount: numericAmount,
            description: description || undefined,
        };

        if (editingTransfer) {
            updateDocumentNonBlocking(doc(firestore, 'accountTransfers', editingTransfer.id), transferToSave);
             toast({ title: "Succès", description: "Le virement a été mis à jour." });
        } else {
            addDocumentNonBlocking(collection(firestore, 'accountTransfers'), transferToSave);
            toast({ title: "Succès", description: "Le virement a été enregistré." });
        }
        
        setIsDialogOpen(false);
        setEditingTransfer(null);
        setNewTransfer(initialFormState);
    };

    const openDialog = (transfer: AccountTransfer | null = null) => {
        if (transfer) {
            setEditingTransfer({ ...transfer, amount: String(transfer.amount) });
        } else {
            setEditingTransfer(null);
            setNewTransfer(initialFormState);
        }
        setIsDialogOpen(true);
    };

    const handleDeleteTransfer = (transferId: string) => {
        if (!firestore) return;
        deleteDocumentNonBlocking(doc(firestore, 'accountTransfers', transferId));
        toast({ title: "Supprimé", description: "Le virement a été supprimé." });
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { id, value } = e.target;
        const stateSetter = editingTransfer ? setEditingTransfer : setNewTransfer;
        // @ts-ignore
        stateSetter(prev => ({ ...prev, [id]: value }));
    };

    const handleSelectChange = (field: 'fromAccount' | 'toAccount', value: AccountType) => {
        const stateSetter = editingTransfer ? setEditingTransfer : setNewTransfer;
        // @ts-ignore
        stateSetter(prev => ({...prev, [field]: value}));
    };
    
    const currentTransferData = editingTransfer || newTransfer;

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
                    <h1 className="text-3xl font-headline font-bold tracking-tight">Virements de Compte</h1>
                </div>
                {!isReadOnly && (
                    <Dialog open={isDialogOpen} onOpenChange={(open) => {
                        setIsDialogOpen(open);
                        if (!open) setEditingTransfer(null);
                    }}>
                        <DialogTrigger asChild>
                            <Button onClick={() => openDialog()}>
                                <PlusCircle className="mr-2 h-4 w-4" />
                                Nouveau Virement
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-md">
                            <form onSubmit={handleSaveTransfer}>
                                <DialogHeader>
                                    <DialogTitle className="font-headline">{editingTransfer ? 'Modifier' : 'Enregistrer'} un virement</DialogTitle>
                                    <DialogDescription>
                                        Transférez des fonds entre vos comptes internes.
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="grid gap-4 py-4">
                                    <div className="grid grid-cols-4 items-center gap-4">
                                        <Label htmlFor="date" className="text-right">Date</Label>
                                        <Input id="date" type="date" value={currentTransferData.date.substring(0,10)} onChange={handleInputChange} className="col-span-3" />
                                    </div>
                                    <div className="grid grid-cols-4 items-center gap-4">
                                        <Label htmlFor="fromAccount" className="text-right">De</Label>
                                        <Select value={currentTransferData.fromAccount} onValueChange={(value) => handleSelectChange('fromAccount', value as any)}>
                                            <SelectTrigger className="col-span-3">
                                                <SelectValue placeholder="Compte source" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {accountTypes.map(acc => <SelectItem key={acc} value={acc}>{acc}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="grid grid-cols-4 items-center gap-4">
                                        <Label htmlFor="toAccount" className="text-right">Vers</Label>
                                        <Select value={currentTransferData.toAccount} onValueChange={(value) => handleSelectChange('toAccount', value as any)}>
                                            <SelectTrigger className="col-span-3">
                                                <SelectValue placeholder="Compte destination" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {accountTypes.map(acc => <SelectItem key={acc} value={acc}>{acc}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="grid grid-cols-4 items-center gap-4">
                                        <Label htmlFor="amount" className="text-right">Montant</Label>
                                        <Input id="amount" type="number" placeholder="0.00" value={currentTransferData.amount} onChange={handleInputChange} className="col-span-3" />
                                    </div>
                                    <div className="grid grid-cols-4 items-center gap-4">
                                        <Label htmlFor="description" className="text-right">Description</Label>
                                        <Input id="description" placeholder="Optionnel" value={currentTransferData.description} onChange={handleInputChange} className="col-span-3" />
                                    </div>
                                </div>
                                <DialogFooter>
                                    <Button type="submit">{editingTransfer ? 'Mettre à jour' : 'Enregistrer'}</Button>
                                </DialogFooter>
                            </form>
                        </DialogContent>
                    </Dialog>
                )}
            </div>
            
             <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Solde Caisse</CardTitle>
                        <Wallet className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        {isLoading ? <div className="h-8 w-2/3 bg-muted rounded animate-pulse"></div> : <div className="text-2xl font-bold">{accountBalances['Caisse'].toLocaleString('fr-FR')} Fcfa</div>}
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Solde Banque</CardTitle>
                        <Landmark className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        {isLoading ? <div className="h-8 w-2/3 bg-muted rounded animate-pulse"></div> : <div className="text-2xl font-bold">{accountBalances['Banque'].toLocaleString('fr-FR')} Fcfa</div>}
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Solde Espèce</CardTitle>
                        <Coins className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        {isLoading ? <div className="h-8 w-2/3 bg-muted rounded animate-pulse"></div> : <div className="text-2xl font-bold">{accountBalances['Espèce'].toLocaleString('fr-FR')} Fcfa</div>}
                    </CardContent>
                </Card>
                <Card className="bg-primary/10 border-primary">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Solde Total</CardTitle>
                        <Scale className="h-4 w-4 text-primary" />
                    </CardHeader>
                    <CardContent>
                        {isLoading ? <div className="h-8 w-2/3 bg-muted rounded animate-pulse"></div> : <div className="text-2xl font-bold text-primary">{totalBalance.toLocaleString('fr-FR')} Fcfa</div>}
                    </CardContent>
                </Card>
            </div>


            <Card>
                <CardHeader>
                    <CardTitle className="font-headline">Historique des Virements</CardTitle>
                    <CardDescription>Liste de tous les mouvements de fonds internes.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Date</TableHead>
                                <TableHead>De</TableHead>
                                <TableHead>Vers</TableHead>
                                <TableHead>Description</TableHead>
                                <TableHead className="text-right">Montant</TableHead>
                                {!isReadOnly && <TableHead className="w-[80px] text-center">Actions</TableHead>}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoadingTransfers && (
                                <TableRow>
                                    <TableCell colSpan={6} className="text-center">Chargement des virements...</TableCell>
                                </TableRow>
                            )}
                            {transfersData?.map((transfer) => (
                                <TableRow key={transfer.id}>
                                    <TableCell>{format(new Date(transfer.date), 'dd MMMM yyyy', { locale: fr })}</TableCell>
                                    <TableCell className="font-medium">{transfer.fromAccount}</TableCell>
                                    <TableCell className="font-medium">{transfer.toAccount}</TableCell>
                                    <TableCell className="text-muted-foreground">{transfer.description || '-'}</TableCell>
                                    <TableCell className="text-right font-semibold">{transfer.amount.toLocaleString('fr-FR')} Fcfa</TableCell>
                                    {!isReadOnly && (
                                        <TableCell className="text-center">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon"><MoreHorizontal /></Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent>
                                                    {isManager && (
                                                        <DropdownMenuItem onClick={() => openDialog(transfer)}>
                                                            <Edit className="mr-2 h-4 w-4" /> Modifier
                                                        </DropdownMenuItem>
                                                    )}
                                                    <AlertDialog>
                                                        <AlertDialogTrigger asChild>
                                                             <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive" disabled={!isManager}>
                                                                <Trash2 className="mr-2 h-4 w-4" /> Supprimer
                                                            </DropdownMenuItem>
                                                        </AlertDialogTrigger>
                                                        <AlertDialogContent>
                                                            <AlertDialogHeader>
                                                                <AlertDialogTitle>Êtes-vous sûr ?</AlertDialogTitle>
                                                                <AlertDialogDescription>
                                                                    Cette action est irréversible et supprimera définitivement ce virement.
                                                                </AlertDialogDescription>
                                                            </AlertDialogHeader>
                                                            <AlertDialogFooter>
                                                                <AlertDialogCancel>Annuler</AlertDialogCancel>
                                                                <AlertDialogAction onClick={() => handleDeleteTransfer(transfer.id)}>Supprimer</AlertDialogAction>
                                                            </AlertDialogFooter>
                                                        </AlertDialogContent>
                                                    </AlertDialog>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    )}
                                </TableRow>
                            ))}
                            {!isLoadingTransfers && (!transfersData || transfersData.length === 0) && (
                                <TableRow>
                                    <TableCell colSpan={6} className="text-center h-24">Aucun virement trouvé.</TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
