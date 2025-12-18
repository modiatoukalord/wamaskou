
'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { DollarSign, PlusCircle, ArrowLeft, MoreHorizontal, Edit, Trash2 } from "lucide-react";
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
} from "@/components/ui/alert-dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import Link from "next/link";
import { format } from "date-fns";
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, query, doc } from 'firebase/firestore';
import type { Expense } from '@/lib/types';
import { addDocumentNonBlocking, updateDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useToast } from '@/hooks/use-toast';


export default function ExpensesPage() {
    const { firestore } = useFirebase();
    const { toast } = useToast();

    const expensesQuery = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'expenses'));
    }, [firestore]);

    const { data: expensesData, isLoading } = useCollection<Expense>(expensesQuery);

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
    const [newExpense, setNewExpense] = useState({
        date: new Date().toISOString().substring(0, 10),
        description: '',
        category: '',
        amount: '',
    });
    
    const sortedExpensesData = useMemo(() => {
        if (!expensesData) return [];
        return [...expensesData].sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [expensesData]);

    const monthExpenses = useMemo(() => {
        return expensesData
        ?.filter(exp => new Date(exp.date).getMonth() === new Date().getMonth())
        .reduce((sum, exp) => sum + exp.amount, 0) || 0;
    }, [expensesData]);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { id, value } = e.target;
        const stateSetter = editingExpense ? setEditingExpense : setNewExpense;
        // @ts-ignore
        stateSetter(prev => ({ ...prev, [id]: value }));
    };

    const handleSaveExpense = async () => {
        if (!firestore) return;

        const expenseDetails = editingExpense || newExpense;
        const expenseToSave = {
            date: expenseDetails.date,
            description: expenseDetails.description,
            category: expenseDetails.category as any,
            amount: parseFloat(expenseDetails.amount as string),
        };

        if (!expenseToSave.description || !expenseToSave.category || isNaN(expenseToSave.amount)) {
            toast({ variant: 'destructive', title: "Erreur", description: "Veuillez remplir tous les champs correctement." });
            return;
        }
        
        if (editingExpense) {
            updateDocumentNonBlocking(doc(firestore, 'expenses', editingExpense.id), expenseToSave);
            toast({ title: "Succès", description: "La dépense a été mise à jour." });
        } else {
            addDocumentNonBlocking(collection(firestore, 'expenses'), expenseToSave);
            toast({ title: "Succès", description: "La dépense a été ajoutée." });
        }

        // Reset form and close dialog
        setIsDialogOpen(false);
        setEditingExpense(null);
        setNewExpense({
            date: new Date().toISOString().substring(0, 10),
            description: '',
            category: '',
            amount: '',
        });
    };
    
    const openDialog = (expense: Expense | null = null) => {
        if (expense) {
            setEditingExpense({ ...expense, amount: String(expense.amount) });
        } else {
            setEditingExpense(null);
            setNewExpense({
                date: new Date().toISOString().substring(0, 10),
                description: '',
                category: '',
                amount: '',
            });
        }
        setIsDialogOpen(true);
    };

    const handleDeleteExpense = (expenseId: string) => {
        if (!firestore) return;
        deleteDocumentNonBlocking(doc(firestore, 'expenses', expenseId));
        toast({ title: "Supprimé", description: "La dépense a été supprimée." });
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
                    <h1 className="text-3xl font-headline font-bold tracking-tight">Dépenses</h1>
                </div>
                <Dialog open={isDialogOpen} onOpenChange={open => {
                    setIsDialogOpen(open);
                    if (!open) setEditingExpense(null);
                }}>
                    <DialogTrigger asChild>
                        <Button onClick={() => openDialog()}>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Ajouter une dépense
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[425px]">
                        <DialogHeader>
                            <DialogTitle className="font-headline">{editingExpense ? 'Modifier la' : 'Ajouter une nouvelle'} dépense</DialogTitle>
                            <DialogDescription>
                                {editingExpense ? 'Modifiez les détails de cette dépense.' : 'Ajoutez une nouvelle dépense à vos registres.'}
                            </DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                             <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="date" className="text-right">Date</Label>
                                <Input id="date" type="date" value={(editingExpense || newExpense).date.substring(0,10)} onChange={handleInputChange} className="col-span-3" />
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="description" className="text-right">Description</Label>
                                <Input id="description" placeholder="ex: Achat de farine" value={(editingExpense || newExpense).description} onChange={handleInputChange} className="col-span-3" />
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="category" className="text-right">Catégorie</Label>
                                <Input id="category" placeholder="ex: Ingrédients" value={(editingExpense || newExpense).category} onChange={handleInputChange} className="col-span-3" />
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="amount" className="text-right">Montant</Label>
                                <Input id="amount" type="number" placeholder="0.00" value={(editingExpense || newExpense).amount} onChange={handleInputChange} className="col-span-3" />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="submit" onClick={handleSaveExpense}>Enregistrer</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Dépenses de ce mois</CardTitle>
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{monthExpenses.toLocaleString('fr-FR')} Fcfa</div>
                    </CardContent>
                </Card>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="font-headline">Historique des dépenses</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Date</TableHead>
                                <TableHead>Description</TableHead>
                                <TableHead>Catégorie</TableHead>
                                <TableHead className="text-right">Montant</TableHead>
                                <TableHead className="w-[80px]"></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoading && (
                                <TableRow>
                                    <TableCell colSpan={5} className="text-center">Chargement des dépenses...</TableCell>
                                </TableRow>
                            )}
                            {!isLoading && sortedExpensesData && sortedExpensesData.map((expense) => (
                                <TableRow key={expense.id}>
                                    <TableCell>{format(new Date(expense.date), 'dd/MM/yyyy')}</TableCell>
                                    <TableCell className="font-medium">{expense.description}</TableCell>
                                    <TableCell>
                                        <Badge variant="outline">{expense.category}</Badge>
                                    </TableCell>
                                    <TableCell className="text-right">{expense.amount.toLocaleString('fr-FR')} Fcfa</TableCell>
                                    <TableCell>
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="icon"><MoreHorizontal /></Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent>
                                                <DropdownMenuItem onClick={() => openDialog(expense)}>
                                                    <Edit className="mr-2 h-4 w-4" /> Modifier
                                                </DropdownMenuItem>
                                                <AlertDialog>
                                                    <AlertDialogTrigger asChild>
                                                        <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive">
                                                            <Trash2 className="mr-2 h-4 w-4" /> Supprimer
                                                        </DropdownMenuItem>
                                                    </AlertDialogTrigger>
                                                    <AlertDialogContent>
                                                        <AlertDialogHeader>
                                                            <AlertDialogTitle>Êtes-vous sûr ?</AlertDialogTitle>
                                                            <AlertDialogDescription>
                                                                Cette action est irréversible et supprimera définitivement cette dépense.
                                                            </AlertDialogDescription>
                                                        </AlertDialogHeader>
                                                        <AlertDialogFooter>
                                                            <AlertDialogCancel>Annuler</AlertDialogCancel>
                                                            <AlertDialogAction onClick={() => handleDeleteExpense(expense.id)}>Supprimer</AlertDialogAction>
                                                        </AlertDialogFooter>
                                                    </AlertDialogContent>
                                                </AlertDialog>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                </TableRow>
                            ))}
                            {!isLoading && (!sortedExpensesData || sortedExpensesData.length === 0) && (
                                <TableRow>
                                    <TableCell colSpan={5} className="text-center">Aucune dépense trouvée. Commencez par en ajouter une !</TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
