
'use client';

import React, { useState, useMemo } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlusCircle, ArrowLeft, ArrowRightLeft } from "lucide-react";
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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { useFirebase, useCollection, useMemoFirebase } from "@/firebase";
import { collection, query, orderBy } from "firebase/firestore";
import { addDocumentNonBlocking } from "@/firebase/non-blocking-updates";
import { useToast } from "@/hooks/use-toast";
import type { AccountTransfer } from '@/lib/types';
import { useUserPermissions } from '@/lib/permissions';

const accountTypes = ['Caisse', 'Banque', 'Espèce'] as const;

export default function TransfersPage() {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const { userRole } = useUserPermissions();
    const isReadOnly = userRole !== 'Manager' && userRole !== 'RAF';

    const transfersQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'accountTransfers'), orderBy('date', 'desc')) : null, [firestore]);
    const { data: transfersData, isLoading } = useCollection<AccountTransfer>(transfersQuery);

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    
    const initialFormState = {
        date: new Date().toISOString().substring(0, 10),
        fromAccount: '' as (typeof accountTypes)[number] | '',
        toAccount: '' as (typeof accountTypes)[number] | '',
        amount: '',
        description: '',
    };
    const [newTransfer, setNewTransfer] = useState(initialFormState);

    const handleSaveTransfer = () => {
        if (!firestore) return;

        const { date, fromAccount, toAccount, amount, description } = newTransfer;

        if (!fromAccount || !toAccount || !amount || parseFloat(amount) <= 0) {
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
            amount: parseFloat(amount),
            description: description || null,
        };

        addDocumentNonBlocking(collection(firestore, 'accountTransfers'), transferToSave);
        toast({ title: "Succès", description: "Le virement a été enregistré." });
        
        setIsDialogOpen(false);
        setNewTransfer(initialFormState);
    };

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
                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                        <DialogTrigger asChild>
                            <Button>
                                <PlusCircle className="mr-2 h-4 w-4" />
                                Nouveau Virement
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-md">
                            <DialogHeader>
                                <DialogTitle className="font-headline">Enregistrer un virement</DialogTitle>
                                <DialogDescription>
                                    Transférez des fonds entre vos comptes internes.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="grid gap-4 py-4">
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="date" className="text-right">Date</Label>
                                    <Input id="date" type="date" value={newTransfer.date} onChange={(e) => setNewTransfer(p => ({...p, date: e.target.value}))} className="col-span-3" />
                                </div>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="fromAccount" className="text-right">De</Label>
                                    <Select value={newTransfer.fromAccount} onValueChange={(value) => setNewTransfer(p => ({...p, fromAccount: value as any}))}>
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
                                    <Select value={newTransfer.toAccount} onValueChange={(value) => setNewTransfer(p => ({...p, toAccount: value as any}))}>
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
                                    <Input id="amount" type="number" placeholder="0.00" value={newTransfer.amount} onChange={(e) => setNewTransfer(p => ({...p, amount: e.target.value}))} className="col-span-3" />
                                </div>
                                 <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="description" className="text-right">Description</Label>
                                    <Input id="description" placeholder="Optionnel" value={newTransfer.description} onChange={(e) => setNewTransfer(p => ({...p, description: e.target.value}))} className="col-span-3" />
                                </div>
                            </div>
                            <DialogFooter>
                                <Button onClick={handleSaveTransfer}>Enregistrer</Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                )}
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
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoading && (
                                <TableRow>
                                    <TableCell colSpan={5} className="text-center">Chargement des virements...</TableCell>
                                </TableRow>
                            )}
                            {transfersData?.map((transfer) => (
                                <TableRow key={transfer.id}>
                                    <TableCell>{format(new Date(transfer.date), 'dd MMMM yyyy', { locale: fr })}</TableCell>
                                    <TableCell className="font-medium">{transfer.fromAccount}</TableCell>
                                    <TableCell className="font-medium">{transfer.toAccount}</TableCell>
                                    <TableCell className="text-muted-foreground">{transfer.description || '-'}</TableCell>
                                    <TableCell className="text-right font-semibold">{transfer.amount.toLocaleString('fr-FR')} Fcfa</TableCell>
                                </TableRow>
                            ))}
                            {!isLoading && (!transfersData || transfersData.length === 0) && (
                                <TableRow>
                                    <TableCell colSpan={5} className="text-center h-24">Aucun virement trouvé.</TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
