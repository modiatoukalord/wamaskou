
'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { DollarSign, PlusCircle, ArrowLeft, Truck, X, MoreHorizontal, Edit, Trash2 } from "lucide-react";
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
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import Link from "next/link";
import { format, subDays } from "date-fns";
import { useCollection, useFirebase, useMemoFirebase, FirestorePermissionError } from '@/firebase';
import { collection, query, where, writeBatch, doc, getDocs } from 'firebase/firestore';
import type { Expense, InventoryItem, InventoryMovement, AccountType } from '@/lib/types';
import { addDocumentNonBlocking, deleteDocumentNonBlocking, updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useUserPermissions } from '@/lib/permissions';
import { useDeleteProcurementExpense, useUpdateProcurementExpense } from '@/firebase/functions';
import { errorEmitter } from '@/firebase/error-emitter';

type ProcurementItem = {
    ingredientId: string;
    quantity: string;
    price: string;
};

const expenseCategories = ['Matières premières', 'Logistique', 'Maintenance', 'Impôt et taxe', 'Personnel', 'Autres'];
const accountTypes: AccountType[] = ['Caisse', 'Banque', 'Espèce'];


export default function ProcurementPage() {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const { userRole } = useUserPermissions();
    const isManager = userRole === 'Manager';
    const isReadOnly = !['Manager', 'RAF', 'Responsable PEC'].includes(userRole || '');
    const deleteProcurementExpense = useDeleteProcurementExpense();
    const updateProcurementExpense = useUpdateProcurementExpense();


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
    const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
    
    // State for general expenses
    const [newExpense, setNewExpense] = useState({
        date: new Date().toISOString().substring(0, 10),
        description: '',
        category: '',
        amount: '',
        account: 'Caisse' as AccountType,
    });

    // State for raw material procurement
    const [procurementItems, setProcurementItems] = useState<ProcurementItem[]>([{ ingredientId: '', quantity: '', price: '' }]);
    const [procurementAccount, setProcurementAccount] = useState<AccountType>('Caisse');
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
        const stateSetter = editingExpense ? setEditingExpense : setNewExpense;
        // @ts-ignore
        stateSetter(prev => ({ ...prev, [id]: value }));
    };
    
    const handleCategoryChange = (value: string) => {
        const category = value as any;
        setNewExpense(prev => ({ ...prev, category, date: new Date().toISOString().substring(0, 10) }));
         if (editingExpense) {
            setEditingExpense(prev => prev ? ({...prev, category }) : null);
        }
    };
    
    const handleAccountChange = (value: AccountType) => {
        if ((editingExpense || newExpense).category === 'Matières premières') {
            setProcurementAccount(value);
        } else {
            setNewExpense(prev => ({ ...prev, account: value }));
            if (editingExpense) {
                setEditingExpense(prev => prev ? ({...prev, account: value }) : null);
            }
        }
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

    const handleAddExpense = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!firestore) return;
        
        const currentExpense = editingExpense || newExpense;

        if (currentExpense.category === 'Matières premières') {
            if (editingExpense) {
                // Logic for UPDATING a procurement expense
                const item = procurementItems[0];
                const quantity = parseFloat(item.quantity);
                const price = parseFloat(item.price);
                const ingredient = ingredientsData?.find(i => i.id === item.ingredientId);
    
                if (!ingredient || isNaN(quantity) || quantity <= 0 || isNaN(price) || price <= 0) {
                    toast({ variant: 'destructive', title: 'Erreur', description: 'Données de l\'article invalides.' });
                    return;
                }
    
                try {
                    const result = await updateProcurementExpense({
                        expenseId: editingExpense.id,
                        updates: {
                            date: currentExpense.date,
                            description: `Achat - ${ingredient.name} (${quantity} ${ingredient.unit})`,
                            amount: price,
                            account: procurementAccount,
                        },
                        newMovement: {
                            ingredientId: ingredient.id,
                            ingredientName: ingredient.name,
                            quantityChange: quantity,
                        }
                    });
                    if (result.data.success) {
                        toast({ title: 'Succès', description: result.data.message });
                    }
                } catch (error: any) {
                    toast({ variant: 'destructive', title: 'Erreur de mise à jour', description: error.message || "Une erreur est survenue." });
                }

            } else {
                 // Logic for CREATING a new procurement expense
                const batch = writeBatch(firestore);

                for (const item of procurementItems) {
                    const quantityChange = parseFloat(item.quantity);
                    const price = parseFloat(item.price);
                    const ingredient = ingredientsData?.find(i => i.id === item.ingredientId);

                    if (!ingredient || isNaN(quantityChange) || quantityChange <= 0 || isNaN(price) || price <= 0) {
                        continue; // Skip invalid items
                    }

                    const expenseDocRef = doc(collection(firestore, 'expenses'));
                    const expenseData: Omit<Expense, 'id'> = {
                        date: newExpense.date,
                        description: `Achat - ${ingredient.name} (${quantityChange} ${ingredient.unit})`,
                        category: 'Matières premières',
                        amount: price,
                        account: procurementAccount,
                    };
                    batch.set(expenseDocRef, expenseData);

                    const inventoryDocRef = doc(firestore, 'inventoryItems', ingredient.id);
                    const newQuantity = (ingredient.quantity || 0) + quantityChange;
                    batch.update(inventoryDocRef, { quantity: newQuantity });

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
                    toast({ title: 'Succès', description: 'Les achats de matières premières ont été enregistrés.' });
                } catch (error) {
                    console.error("Failed to commit batch for procurement:", error);
                    toast({ variant: 'destructive', title: 'Erreur', description: 'Impossible d\'enregistrer les achats.' });
                }
            }
        } else {
            // Handle other expense categories
            const expenseToSave: Omit<Expense, 'id'> = {
                date: currentExpense.date,
                description: currentExpense.description,
                category: currentExpense.category as any,
                amount: parseFloat(currentExpense.amount as string),
                account: (currentExpense as Expense).account || 'Caisse'
            };

            if (!expenseToSave.description || !expenseToSave.category || isNaN(expenseToSave.amount) || !expenseToSave.account) {
                toast({ variant: 'destructive', title: 'Erreur', description: 'Veuillez remplir tous les champs correctement.' });
                return;
            }

            if (editingExpense) {
                updateDocumentNonBlocking(doc(firestore, 'expenses', editingExpense.id), expenseToSave);
                toast({ title: 'Succès', description: 'La charge a été mise à jour.' });
            } else {
                addDocumentNonBlocking(collection(firestore, 'expenses'), expenseToSave);
                toast({ title: 'Succès', description: 'La charge a été ajoutée.' });
            }
        }

        // Reset form and close dialog
        setNewExpense({ date: new Date().toISOString().substring(0, 10), description: '', category: '', amount: '', account: 'Caisse' });
        setProcurementItems([{ ingredientId: '', quantity: '', price: '' }]);
        setProcurementAccount('Caisse');
        setEditingExpense(null);
        setIsDialogOpen(false);
    };

    const openDialog = async (expense: Expense | null = null) => {
        if (!firestore) return;
        if (expense) {
            setEditingExpense({ ...expense, amount: String(expense.amount) });
            if (expense.category === 'Matières premières') {
                // Find related movement to pre-fill form
                const movementsRef = collection(firestore, 'inventoryMovements');
                const q = query(movementsRef, where("relatedDocId", "==", expense.id));
                const querySnapshot = await getDocs(q);
                if (!querySnapshot.empty) {
                    const movement = querySnapshot.docs[0].data() as InventoryMovement;
                    setProcurementItems([{
                        ingredientId: movement.itemId,
                        quantity: String(movement.quantityChange),
                        price: String(expense.amount),
                    }]);
                } else {
                    // Fallback if no movement found
                     setProcurementItems([{ ingredientId: '', quantity: '', price: String(expense.amount) }]);
                }
                setProcurementAccount(expense.account);
            } else {
                setNewExpense({ date: expense.date, description: expense.description, category: expense.category, amount: String(expense.amount), account: expense.account });
            }
        } else {
            setEditingExpense(null);
            setNewExpense({ date: new Date().toISOString().substring(0, 10), description: '', category: '', amount: '', account: 'Caisse' });
            setProcurementItems([{ ingredientId: '', quantity: '', price: '' }]);
            setProcurementAccount('Caisse');
        }
        setIsDialogOpen(true);
    };

    const handleDeleteExpense = async (expense: Expense) => {
        if (!firestore) return;
        
        if (expense.category === 'Matières premières') {
             try {
                const result = await deleteProcurementExpense({ expenseId: expense.id });
                if (result.data.success) {
                    toast({ title: 'Succès', description: result.data.message });
                }
            } catch (error: any) {
                // The cloud function now throws an HttpsError which contains the permission details
                 if (error.code === 'permission-denied') {
                    // This is our custom permission error from the backend
                    const permissionError = new FirestorePermissionError({
                        operation: 'delete', // Simplified for client
                        path: `expenses/${expense.id}`
                    });
                    errorEmitter.emit('permission-error', permissionError);
                } else {
                    toast({ variant: 'destructive', title: 'Erreur Serveur', description: error.message || "Une erreur est survenue lors de la suppression." });
                }
            }
        } else {
            deleteDocumentNonBlocking(doc(firestore, 'expenses', expense.id));
            toast({ title: 'Supprimé', description: 'La charge a été supprimée.' });
        }
    };
    
    const currentData = editingExpense || newExpense;
    let accountValue: AccountType = 'Caisse';
    if(editingExpense) {
        accountValue = editingExpense.account;
    } else if(currentData.category === 'Matières premières') {
        accountValue = procurementAccount;
    } else {
        accountValue = currentData.account;
    }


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
                {!isReadOnly && (
                    <Dialog open={isDialogOpen} onOpenChange={(open) => {
                        setIsDialogOpen(open);
                        if (!open) setEditingExpense(null);
                    }}>
                        <DialogTrigger asChild>
                            <Button onClick={() => openDialog()}>
                                <PlusCircle className="mr-2 h-4 w-4" />
                                Ajouter une charge
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-2xl">
                          <form onSubmit={handleAddExpense}>
                            <DialogHeader>
                                <DialogTitle className="font-headline">{editingExpense ? 'Modifier la' : 'Nouvelle'} Charge Opérationnelle</DialogTitle>
                                <DialogDescription>
                                    Enregistrez une nouvelle charge variable. Si vous sélectionnez "Matières premières", vous pourrez mettre à jour l'inventaire directement.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="grid gap-4 py-4 max-h-[60vh] overflow-y-auto pr-4">
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="date" className="text-right">Date</Label>
                                    <Input id="date" type="date" value={(currentData).date.substring(0, 10)} onChange={handleInputChange} className="col-span-3" />
                                </div>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="category" className="text-right">Catégorie</Label>
                                    <Select value={currentData.category} onValueChange={handleCategoryChange}>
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
                                 <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="account" className="text-right">Compte à débiter</Label>
                                    <Select value={accountValue} onValueChange={handleAccountChange}>
                                        <SelectTrigger className="col-span-3">
                                            <SelectValue placeholder="Sélectionnez un compte" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {accountTypes.map(acc => (
                                                <SelectItem key={acc} value={acc}>{acc}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                {currentData.category === 'Matières premières' ? (
                                    <>
                                        <div className="my-4 border-t"></div>
                                        <h3 className="font-medium text-lg mb-2">Détails des Ingrédients</h3>
                                        {procurementItems.map((item, index) => (
                                            <div key={index} className="grid grid-cols-12 items-end gap-2 border p-3 rounded-lg relative">
                                                <div className="col-span-5">
                                                    <Label htmlFor={`ingredient-${index}`} className="text-xs">Ingrédient</Label>
                                                    <Select value={item.ingredientId} onValueChange={value => handleItemChange(index, 'ingredientId', value)} disabled={!!editingExpense}>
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
                                                        <Button type="button" variant="ghost" size="icon" onClick={() => handleRemoveItem(index)} className="text-destructive h-9 w-9" disabled={!!editingExpense}>
                                                            <X className="h-4 w-4" />
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                        {!editingExpense && (
                                            <Button type="button" variant="outline" onClick={handleAddItem}>
                                                <PlusCircle className="mr-2 h-4 w-4" />
                                                Ajouter un ingrédient
                                            </Button>
                                        )}
                                    </>
                                ) : (
                                    <>
                                        <div className="grid grid-cols-4 items-center gap-4">
                                            <Label htmlFor="description" className="text-right">Description</Label>
                                            <Input id="description" placeholder="ex: Facture électricité SNEL" value={currentData.description} onChange={handleInputChange} className="col-span-3" />
                                        </div>
                                        <div className="grid grid-cols-4 items-center gap-4">
                                            <Label htmlFor="amount" className="text-right">Montant</Label>
                                            <Input id="amount" type="number" placeholder="0.00" value={currentData.amount as string} onChange={handleInputChange} className="col-span-3" />
                                        </div>
                                    </>
                                )}
                            </div>
                            <DialogFooter>
                                <Button type="submit">{editingExpense ? 'Mettre à jour' : 'Enregistrer'}</Button>
                            </DialogFooter>
                          </form>
                        </DialogContent>
                    </Dialog>
                )}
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
                                <TableHead>Compte</TableHead>
                                <TableHead className="text-right">Montant</TableHead>
                                {!isReadOnly && <TableHead className="w-[80px] text-center">Actions</TableHead>}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoading && (
                                <TableRow>
                                    <TableCell colSpan={6} className="text-center">Chargement des données...</TableCell>
                                </TableRow>
                            )}
                            {!isLoading && filteredExpenses && filteredExpenses.map((expense) => (
                                <TableRow key={expense.id}>
                                    <TableCell>{format(new Date(expense.date), 'dd/MM/yyyy')}</TableCell>
                                    <TableCell className="font-medium">{expense.description}</TableCell>
                                    <TableCell>
                                        <Badge variant="outline">{expense.category}</Badge>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant="secondary">{expense.account}</Badge>
                                    </TableCell>
                                    <TableCell className="text-right">{expense.amount.toLocaleString('fr-FR')} Fcfa</TableCell>
                                    {!isReadOnly && (
                                        <TableCell className="text-center">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon" disabled={!isManager && expense.category === 'Matières premières'}><MoreHorizontal /></Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent>
                                                    <DropdownMenuItem onClick={() => openDialog(expense)}>
                                                        <Edit className="mr-2 h-4 w-4" /> Modifier
                                                    </DropdownMenuItem>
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
                                                                    {expense.category === 'Matières premières' 
                                                                        ? "Cette action supprimera l'achat et annulera l'ajout de stock correspondant. L'opération est irréversible."
                                                                        : "Cette action est irréversible et supprimera définitivement cette charge."
                                                                    }
                                                                </AlertDialogDescription>
                                                            </AlertDialogHeader>
                                                            <AlertDialogFooter>
                                                                <AlertDialogCancel>Annuler</AlertDialogCancel>
                                                                <AlertDialogAction onClick={() => handleDeleteExpense(expense)}>Supprimer</AlertDialogAction>
                                                            </AlertDialogFooter>
                                                        </AlertDialogContent>
                                                    </AlertDialog>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    )}
                                </TableRow>
                            ))}
                            {!isLoading && (!filteredExpenses || filteredExpenses.length === 0) && (
                                <TableRow>
                                    <TableCell colSpan={6} className="text-center h-24">Aucune charge trouvée pour cette catégorie.</TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
