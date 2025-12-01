'use client';

import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { DollarSign, PlusCircle, ArrowLeft, Truck } from "lucide-react";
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
import Link from "next/link";
import { format } from "date-fns";
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, query } from 'firebase/firestore';
import type { Expense } from '@/lib/types';
import { addDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';


export default function ProcurementPage() {
    const { firestore } = useFirebase();

    const expensesQuery = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'expenses'));
    }, [firestore]);

    const { data: expensesData, isLoading } = useCollection<Expense>(expensesQuery);

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [newExpense, setNewExpense] = useState({
        date: new Date().toISOString().substring(0, 10),
        description: '',
        category: '',
        amount: '',
    });

    const monthExpenses = expensesData
        ?.filter(exp => new Date(exp.date).getMonth() === new Date().getMonth())
        .reduce((sum, exp) => sum + exp.amount, 0) || 0;

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { id, value } = e.target;
        setNewExpense(prev => ({ ...prev, [id]: value }));
    };
    
    const handleCategoryChange = (value: string) => {
        setNewExpense(prev => ({ ...prev, category: value }));
    };

    const handleAddExpense = async () => {
        if (!firestore) return;

        const expenseToSave = {
            date: newExpense.date,
            description: newExpense.description,
            category: newExpense.category as any, // Consider a select for categories later
            amount: parseFloat(newExpense.amount),
        };

        if (!expenseToSave.description || !expenseToSave.category || isNaN(expenseToSave.amount)) {
            // Basic validation
            alert("Veuillez remplir tous les champs correctement.");
            return;
        }
        
        const expensesCollection = collection(firestore, 'expenses');
        addDocumentNonBlocking(expensesCollection, expenseToSave);

        // Reset form and close dialog
        setNewExpense({
            date: new Date().toISOString().substring(0, 10),
            description: '',
            category: '',
            amount: '',
        });
        setIsDialogOpen(false);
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
                    <h1 className="text-3xl font-headline font-bold tracking-tight">Approvisionnement</h1>
                </div>
                <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                    <DialogTrigger asChild>
                        <Button>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Ajouter une charge
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[425px]">
                        <DialogHeader>
                            <DialogTitle className="font-headline">Nouvelle Charge d'Approvisionnement</DialogTitle>
                            <DialogDescription>
                                Enregistrez une nouvelle charge variable (ingrédients, transport, etc.).
                            </DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="date" className="text-right">Date</Label>
                                <Input id="date" type="date" value={newExpense.date} onChange={handleInputChange} className="col-span-3" />
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="description" className="text-right">Description</Label>
                                <Input id="description" placeholder="ex: Achat de farine T55" value={newExpense.description} onChange={handleInputChange} className="col-span-3" />
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="category" className="text-right">Catégorie</Label>
                                <Select value={newExpense.category} onValueChange={handleCategoryChange}>
                                    <SelectTrigger className="col-span-3">
                                        <SelectValue placeholder="Sélectionnez une catégorie" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="Transport">Transport</SelectItem>
                                        <SelectItem value="Maintenance">Maintenance</SelectItem>
                                        <SelectItem value="Matières premières">Matières premières</SelectItem>
                                        <SelectItem value="Autres">Autres</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="amount" className="text-right">Montant</Label>
                                <Input id="amount" type="number" placeholder="0.00" value={newExpense.amount} onChange={handleInputChange} className="col-span-3" />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="submit" onClick={handleAddExpense}>Enregistrer la charge</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Approvisionnements de ce mois</CardTitle>
                        <Truck className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{monthExpenses.toFixed(2)} Fcfa</div>
                    </CardContent>
                </Card>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="font-headline">Historique des Approvisionnements</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Date</TableHead>
                                <TableHead>Description</TableHead>
                                <TableHead>Catégorie</TableHead>
                                <TableHead className="text-right">Montant</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoading && (
                                <TableRow>
                                    <TableCell colSpan={4} className="text-center">Chargement des données...</TableCell>
                                </TableRow>
                            )}
                            {!isLoading && expensesData && expensesData.map((expense) => (
                                <TableRow key={expense.id}>
                                    <TableCell>{format(new Date(expense.date), 'dd/MM/yyyy')}</TableCell>
                                    <TableCell className="font-medium">{expense.description}</TableCell>
                                    <TableCell>
                                        <Badge variant="outline">{expense.category}</Badge>
                                    </TableCell>
                                    <TableCell className="text-right">{expense.amount.toFixed(2)} Fcfa</TableCell>
                                </TableRow>
                            ))}
                            {!isLoading && (!expensesData || expensesData.length === 0) && (
                                <TableRow>
                                    <TableCell colSpan={4} className="text-center">Aucune charge d'approvisionnement trouvée.</TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
