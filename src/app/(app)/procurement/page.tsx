'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { DollarSign, PlusCircle, ArrowLeft, Truck, X } from "lucide-react";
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
import { collection, query, where, writeBatch, doc } from 'firebase/firestore';
import type { Expense, InventoryItem, InventoryMovement } from '@/lib/types';
import { addDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type ProcurementItem = {
    ingredientId: string;
    quantity: string;
    price: string;
};

const expenseCategories = ['Matières premières', 'Logistique', 'Maintenance', 'Autres'];

export default function ProcurementPage() {
    const { firestore } = useFirebase();

    const expensesQuery = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'expenses'));
    }, [firestore]);

    const { data: expensesData, isLoading } = useCollection<Expense>(expensesQuery);

    const ingredientsQuery = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'inventoryItems'), where('type', '==', 'Ingredient'));
    }, [firestore]);
    const { data: ingredientsData, isLoading: isLoadingIngredients } = useCollection<InventoryItem>(ingredientsQuery);


    const [isDialogOpen, setIsDialogOpen] = useState(false);
    
    // State for general expenses
    const [newExpense, setNewExpense] = useState({
        date: new Date().toISOString().substring(0, 10),
        description: '',
        category: '',
        amount: '',
    });

    // State for raw material procurement
    const [procurementItems, setProcurementItems] = useState<ProcurementItem[]>([{ ingredientId: '', quantity: '', price: '' }]);
    const [filterCategory, setFilterCategory] = useState<string>('all');


    const filteredExpenses = useMemo(() => {
        if (!expensesData) return [];
        const sortedData = [...expensesData].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        if (filterCategory === 'all') return sortedData;
        return sortedData.filter(expense => expense.category === filterCategory);
    }, [expensesData, filterCategory]);

    const totalFilteredExpenses = useMemo(() => {
        return filteredExpenses.reduce((sum, exp) => sum + exp.amount, 0);
    }, [filteredExpenses]);


    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { id, value } = e.target;
        setNewExpense(prev => ({ ...prev, [id]: value }));
    };
    
    const handleCategoryChange = (value: string) => {
        setNewExpense(prev => ({ ...prev, category: value, date: new Date().toISOString().substring(0, 10) }));
    };

    const handleItemChange = (index: number, field: keyof ProcurementItem, value: string) => {
        const updatedItems = [...procurementItems];
        updatedItems[index][field] = value;
        setProcurementItems(updatedItems);
    };
    
    const handleAddItem = () => {
        setProcurementItems([...procurementItems, { ingredientId: '', quantity: '', price: '' }]);
    };
    
    const handleRemoveItem = (index: number) => {
        setProcurementItems(procurementItems.filter((_, i) => i !== index));
    };

    const handleAddExpense = async () => {
        if (!firestore) return;

        if (newExpense.category === 'Matières premières') {
            const batch = writeBatch(firestore);

            for (const item of procurementItems) {
                const quantityChange = parseFloat(item.quantity);
                const price = parseFloat(item.price);
                const ingredient = ingredientsData?.find(i => i.id === item.ingredientId);

                if (!ingredient || isNaN(quantityChange) || quantityChange <= 0 || isNaN(price) || price <= 0) {
                    continue; // Skip invalid items
                }

                // 1. Create an expense document
                const expenseDocRef = doc(collection(firestore, 'expenses'));
                const expenseData: Omit<Expense, 'id'> = {
                    date: newExpense.date,
                    description: `Achat - ${ingredient.name} (${quantityChange} ${ingredient.unit})`,
                    category: 'Matières premières' as any,
                    amount: price,
                };
                batch.set(expenseDocRef, expenseData);

                // 2. Update inventory quantity
                const inventoryDocRef = doc(firestore, 'inventoryItems', ingredient.id);
                const newQuantity = (ingredient.quantity || 0) + quantityChange;
                batch.update(inventoryDocRef, { quantity: newQuantity });

                // 3. Create an inventory movement log
                const movementDocRef = doc(collection(firestore, 'inventoryMovements'));
                const movementData: Omit<InventoryMovement, 'id'> = {
                    date: newExpense.date,
                    itemId: ingredient.id,
                    itemName: ingredient.name,
                    type: 'Achat',
                    quantityChange: quantityChange,
                    newQuantity: newQuantity,
                    relatedDocId: expenseDocRef.id
                };
                batch.set(movementDocRef, movementData);
            }

            try {
                await batch.commit();
            } catch (error) {
                console.error("Failed to commit batch for procurement:", error);
                // Handle error (e.g., show a toast to the user)
            }
        } else {
            // Handle other expense categories
            const expenseToSave = {
                date: newExpense.date,
                description: newExpense.description,
                category: newExpense.category as any,
                amount: parseFloat(newExpense.amount),
            };

            if (!expenseToSave.description || !expenseToSave.category || isNaN(expenseToSave.amount)) {
                alert("Veuillez remplir tous les champs correctement.");
                return;
            }
            addDocumentNonBlocking(collection(firestore, 'expenses'), expenseToSave);
        }

        // Reset form and close dialog
        setNewExpense({ date: new Date().toISOString().substring(0, 10), description: '', category: '', amount: '' });
        setProcurementItems([{ ingredientId: '', quantity: '', price: '' }]);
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
                    <h1 className="text-3xl font-headline font-bold tracking-tight">Charges Opérationnelles</h1>
                </div>
                <Dialog open={isDialogOpen} onOpenChange={(open) => {
                    if (open) {
                        setNewExpense(prev => ({ ...prev, date: new Date().toISOString().substring(0, 10) }));
                    }
                    setIsDialogOpen(open)
                }}>
                    <DialogTrigger asChild>
                        <Button>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Ajouter une charge
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-2xl">
                        <DialogHeader>
                            <DialogTitle className="font-headline">Nouvelle Charge Opérationnelle</DialogTitle>
                            <DialogDescription>
                                Enregistrez une nouvelle charge variable. Si vous sélectionnez "Matières premières", vous pourrez mettre à jour l'inventaire directement.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 py-4 max-h-[60vh] overflow-y-auto pr-4">
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="date" className="text-right">Date</Label>
                                <Input id="date" type="date" value={newExpense.date} disabled className="col-span-3" />
                            </div>
                           <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="category" className="text-right">Catégorie</Label>
                                <Select value={newExpense.category} onValueChange={handleCategoryChange}>
                                    <SelectTrigger className="col-span-3">
                                        <SelectValue placeholder="Sélectionnez une catégorie" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {expenseCategories.map(cat => (
                                            <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            {newExpense.category === 'Matières premières' ? (
                                <>
                                    <div className="my-4 border-t"></div>
                                    <h3 className="font-medium text-lg mb-2">Détails des Ingrédients</h3>
                                    {procurementItems.map((item, index) => (
                                        <div key={index} className="grid grid-cols-12 items-end gap-2 border p-3 rounded-lg relative">
                                            <div className="col-span-5">
                                                <Label htmlFor={`ingredient-${index}`} className="text-xs">Ingrédient</Label>
                                                <Select value={item.ingredientId} onValueChange={value => handleItemChange(index, 'ingredientId', value)}>
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Choisir..." />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {isLoadingIngredients ? <SelectItem value="loading" disabled>Chargement...</SelectItem> :
                                                         (ingredientsData || []).map(ing => <SelectItem key={ing.id} value={ing.id}>{ing.name}</SelectItem>)}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="col-span-3">
                                                <Label htmlFor={`quantity-${index}`} className="text-xs">Quantité</Label>
                                                <Input id={`quantity-${index}`} type="number" placeholder="0" value={item.quantity} onChange={e => handleItemChange(index, 'quantity', e.target.value)} />
                                            </div>
                                            <div className="col-span-3">
                                                <Label htmlFor={`price-${index}`} className="text-xs">Prix Total</Label>
                                                <Input id={`price-${index}`} type="number" placeholder="0.00" value={item.price} onChange={e => handleItemChange(index, 'price', e.target.value)} />
                                            </div>
                                             <div className="col-span-1 flex items-end">
                                                {procurementItems.length > 1 && (
                                                    <Button variant="ghost" size="icon" onClick={() => handleRemoveItem(index)} className="text-destructive h-8 w-8">
                                                        <X className="h-4 w-4" />
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                    <Button variant="outline" onClick={handleAddItem}>
                                        <PlusCircle className="mr-2 h-4 w-4" />
                                        Ajouter un ingrédient
                                    </Button>
                                </>
                            ) : (
                                <>
                                    <div className="grid grid-cols-4 items-center gap-4">
                                        <Label htmlFor="description" className="text-right">Description</Label>
                                        <Input id="description" placeholder="ex: Facture d'électricité" value={newExpense.description} onChange={handleInputChange} className="col-span-3" />
                                    </div>
                                    <div className="grid grid-cols-4 items-center gap-4">
                                        <Label htmlFor="amount" className="text-right">Montant</Label>
                                        <Input id="amount" type="number" placeholder="0.00" value={newExpense.amount} onChange={handleInputChange} className="col-span-3" />
                                    </div>
                                </>
                            )}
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
                        <CardTitle className="text-sm font-medium">Total des Charges Filtrées</CardTitle>
                        <Truck className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{totalFilteredExpenses.toLocaleString('fr-FR')} Fcfa</div>
                        <p className="text-xs text-muted-foreground">
                            {filterCategory === 'all' ? 'Toutes les catégories' : `Catégorie: ${filterCategory}`}
                        </p>
                    </CardContent>
                </Card>
            </div>

            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <CardTitle className="font-headline">Historique des Charges</CardTitle>
                        <div className="flex items-center gap-2">
                            <Select value={filterCategory} onValueChange={setFilterCategory}>
                                <SelectTrigger className="w-[220px]">
                                    <SelectValue placeholder="Filtrer par catégorie" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Toutes les catégories</SelectItem>
                                    {expenseCategories.map(cat => (
                                        <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                             {filterCategory !== 'all' && (
                                <Button variant="ghost" size="icon" onClick={() => setFilterCategory('all')}>
                                    <X className="h-4 w-4" />
                                </Button>
                            )}
                        </div>
                    </div>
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
                            {!isLoading && filteredExpenses && filteredExpenses.map((expense) => (
                                <TableRow key={expense.id}>
                                    <TableCell>{format(new Date(expense.date), 'dd/MM/yyyy')}</TableCell>
                                    <TableCell className="font-medium">{expense.description}</TableCell>
                                    <TableCell>
                                        <Badge variant="outline">{expense.category}</Badge>
                                    </TableCell>
                                    <TableCell className="text-right">{expense.amount.toLocaleString('fr-FR')} Fcfa</TableCell>
                                </TableRow>
                            ))}
                            {!isLoading && (!filteredExpenses || filteredExpenses.length === 0) && (
                                <TableRow>
                                    <TableCell colSpan={4} className="text-center h-24">Aucune charge trouvée pour cette catégorie.</TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}

    