
'use client';

import React, { useState, useMemo } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlusCircle, ArrowLeft, MoreHorizontal, Trash2, Edit, X, BookOpen, ChevronDown } from "lucide-react";
import Link from "next/link";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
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
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useFirebase, useCollection, useMemoFirebase } from "@/firebase";
import { collection, doc, query, where } from "firebase/firestore";
import { addDocumentNonBlocking, deleteDocumentNonBlocking, updateDocumentNonBlocking } from "@/firebase/non-blocking-updates";
import type { Recipe, InventoryItem } from "@/lib/types";
import { useUserPermissions } from '@/lib/permissions';

export default function RecipesPage() {
    const { firestore } = useFirebase();
    const { userRole } = useUserPermissions();
    const isReadOnly = userRole === 'RAF';

    const recipesQuery = useMemoFirebase(() => firestore ? collection(firestore, 'recipes') : null, [firestore]);
    const { data: recipesData, isLoading: isLoadingRecipes } = useCollection<Recipe>(recipesQuery);

    const ingredientsQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'inventoryItems'), where('type', '==', 'Ingredient')) : null, [firestore]);
    const { data: ingredientsData, isLoading: isLoadingIngredients } = useCollection<InventoryItem>(ingredientsQuery);

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
    const initialFormState = { name: '', description: '', instructions: '' };
    const [newRecipe, setNewRecipe] = useState(initialFormState);
    const [ingredients, setIngredients] = useState([{ ingredientId: '', quantity: '' }]);

    const ingredientsMap = useMemo(() => {
        if (!ingredientsData) return new Map<string, InventoryItem>();
        return new Map(ingredientsData.map(i => [i.id, i]));
    }, [ingredientsData]);

    const handleSaveRecipe = (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!firestore) return;
        if (!newRecipe.name) {
            alert("Le nom de la recette est requis.");
            return;
        }

        const recipeIngredients = ingredients
            .map(ing => {
                const ingredientData = ingredientsMap.get(ing.ingredientId);
                if (!ingredientData || !ing.quantity) return null;
                return {
                    ingredientId: ing.ingredientId,
                    ingredientName: ingredientData.name,
                    quantity: parseFloat(ing.quantity),
                    unit: ingredientData.unit,
                };
            })
            .filter((ing): ing is NonNullable<typeof ing> => ing !== null);
        
        if (recipeIngredients.length === 0) {
            alert("Veuillez ajouter au moins un ingrédient valide.");
            return;
        }

        const recipeData = {
            ...newRecipe,
            ingredients: recipeIngredients,
        };

        if (editingRecipe) {
            updateDocumentNonBlocking(doc(firestore, 'recipes', editingRecipe.id), recipeData);
        } else {
            addDocumentNonBlocking(collection(firestore, 'recipes'), recipeData);
        }

        setIsDialogOpen(false);
        setEditingRecipe(null);
        setNewRecipe(initialFormState);
        setIngredients([{ ingredientId: '', quantity: '' }]);
    };
    
    const handleEditRecipe = (recipe: Recipe) => {
        setEditingRecipe(recipe);
        setNewRecipe({ name: recipe.name, description: recipe.description, instructions: recipe.instructions });
        setIngredients(recipe.ingredients.map(ing => ({ ingredientId: ing.ingredientId, quantity: String(ing.quantity) })));
        setIsDialogOpen(true);
    };

    const handleDeleteRecipe = (recipeId: string) => {
        if (!firestore) return;
        deleteDocumentNonBlocking(doc(firestore, 'recipes', recipeId));
    };
    
    const handleIngredientChange = (index: number, field: string, value: string) => {
        const newIngredients = [...ingredients];
        // @ts-ignore
        newIngredients[index][field] = value;
        setIngredients(newIngredients);
    };

    const handleAddIngredient = () => {
        setIngredients([...ingredients, { ingredientId: '', quantity: '' }]);
    };

    const handleRemoveIngredient = (index: number) => {
        setIngredients(ingredients.filter((_, i) => i !== index));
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
                    <h1 className="text-3xl font-headline font-bold tracking-tight">Recettes</h1>
                </div>
                {!isReadOnly && (
                    <Dialog open={isDialogOpen} onOpenChange={(open) => {
                        setIsDialogOpen(open);
                        if (!open) {
                            setEditingRecipe(null);
                            setNewRecipe(initialFormState);
                            setIngredients([{ ingredientId: '', quantity: '' }]);
                        }
                    }}>
                        <DialogTrigger asChild>
                            <Button>
                                <PlusCircle className="mr-2 h-4 w-4" />
                                Nouvelle Recette
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-3xl">
                           <form onSubmit={handleSaveRecipe}>
                            <DialogHeader>
                                <DialogTitle className="font-headline">{editingRecipe ? 'Modifier la' : 'Créer une nouvelle'} recette</DialogTitle>
                                <DialogDescription>
                                    Définissez le nom, les instructions et les ingrédients nécessaires pour ce produit.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="grid gap-6 py-4 max-h-[70vh] overflow-y-auto pr-4">
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="name" className="text-right">Nom</Label>
                                    <Input id="name" value={newRecipe.name} onChange={(e) => setNewRecipe({...newRecipe, name: e.target.value})} className="col-span-3" placeholder="ex: Pain au chocolat" />
                                </div>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="description" className="text-right">Description</Label>
                                    <Input id="description" value={newRecipe.description} onChange={(e) => setNewRecipe({...newRecipe, description: e.target.value})} className="col-span-3" placeholder="Une brève description du produit fini" />
                                </div>
                                
                                <div className="my-4 border-t"></div>

                                <h3 className="font-medium text-lg col-span-4">Ingrédients</h3>
                                
                                {ingredients.map((item, index) => (
                                    <div key={index} className="grid grid-cols-12 items-end gap-2 border p-3 rounded-lg relative">
                                        <div className="col-span-6">
                                            <Label htmlFor={`ingredient-${index}`} className="text-xs">Ingrédient</Label>
                                            <Select value={item.ingredientId} onValueChange={value => handleIngredientChange(index, 'ingredientId', value)}>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Choisir un ingrédient..." />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {isLoadingIngredients ? <SelectItem value="loading" disabled>Chargement...</SelectItem> :
                                                    (ingredientsData || []).map(ing => <SelectItem key={ing.id} value={ing.id}>{ing.name}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="col-span-3">
                                            <Label htmlFor={`quantity-${index}`} className="text-xs">Quantité</Label>
                                            <Input id={`quantity-${index}`} type="number" placeholder="0" value={item.quantity} onChange={e => handleIngredientChange(index, 'quantity', e.target.value)} />
                                        </div>
                                        <div className="col-span-2">
                                            <Label className="text-xs">Unité</Label>
                                            <p className="text-sm pt-2 text-muted-foreground">{ingredientsMap.get(item.ingredientId)?.unit || '...'}</p>
                                        </div>
                                        <div className="col-span-1">
                                            {ingredients.length > 1 && (
                                                <Button type="button" variant="ghost" size="icon" onClick={() => handleRemoveIngredient(index)} className="text-destructive h-9 w-9">
                                                    <X className="h-4 w-4" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                                <Button type="button" variant="outline" onClick={handleAddIngredient}>
                                    <PlusCircle className="mr-2 h-4 w-4" />
                                    Ajouter un ingrédient
                                </Button>
                                
                                <div className="my-4 border-t"></div>
                                
                                <div className="grid w-full gap-2">
                                    <Label htmlFor="instructions">Instructions</Label>
                                    <Textarea id="instructions" value={newRecipe.instructions} onChange={(e) => setNewRecipe({...newRecipe, instructions: e.target.value})} placeholder="Décrivez les étapes de la recette..." rows={6}/>
                                </div>
                            </div>
                            <DialogFooter>
                                <Button type="submit">Enregistrer la recette</Button>
                            </DialogFooter>
                           </form>
                        </DialogContent>
                    </Dialog>
                )}
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="font-headline">Liste des Recettes</CardTitle>
                     <CardDescription>
                        Affichez et gérez les recettes de vos produits.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {isLoadingRecipes ? (
                        <p className="text-center text-muted-foreground">Chargement...</p>
                    ) : (recipesData && recipesData.length > 0) ? (
                        recipesData.map((recipe) => (
                             <Collapsible key={recipe.id} className="border-b last:border-b-0">
                                <div className="flex items-center justify-between p-4">
                                     <CollapsibleTrigger asChild>
                                        <div className="flex-1 cursor-pointer">
                                            <div className="flex items-center">
                                                <BookOpen className="h-5 w-5 mr-3 text-primary"/>
                                                <div>
                                                    <h3 className="font-semibold">{recipe.name}</h3>
                                                    <p className="text-sm text-muted-foreground">{recipe.description}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </CollapsibleTrigger>
                                    <div className="flex items-center gap-2">
                                        <CollapsibleTrigger asChild>
                                            <Button variant="ghost" size="sm">
                                                Voir les détails
                                                <ChevronDown className="h-4 w-4 ml-2 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                                            </Button>
                                        </CollapsibleTrigger>
                                        {!isReadOnly && (
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon"><MoreHorizontal /></Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent>
                                                    <DropdownMenuItem onClick={() => handleEditRecipe(recipe)}><Edit className="mr-2 h-4 w-4" /> Modifier</DropdownMenuItem>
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
                                                                    Cette action est irréversible et supprimera définitivement cette recette.
                                                                </AlertDialogDescription>
                                                            </AlertDialogHeader>
                                                            <AlertDialogFooter>
                                                                <AlertDialogCancel>Annuler</AlertDialogCancel>
                                                                <AlertDialogAction onClick={() => handleDeleteRecipe(recipe.id)}>Supprimer</AlertDialogAction>
                                                            </AlertDialogFooter>
                                                        </AlertDialogContent>
                                                    </AlertDialog>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        )}
                                    </div>
                                </div>
                                <CollapsibleContent className="px-4 pb-4">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-muted/50 p-4 rounded-lg">
                                        <div>
                                            <h4 className="font-semibold mb-2 border-b pb-1">Ingrédients</h4>
                                            <ul className="space-y-1 text-sm list-disc pl-5">
                                                {recipe.ingredients.map((ing, i) => (
                                                    <li key={i}>{ing.quantity} {ing.unit} {ing.ingredientName}</li>
                                                ))}
                                            </ul>
                                        </div>
                                        <div>
                                            <h4 className="font-semibold mb-2 border-b pb-1">Instructions</h4>
                                            <div className="prose prose-sm max-w-none text-foreground whitespace-pre-wrap">{recipe.instructions}</div>
                                        </div>
                                    </div>
                                </CollapsibleContent>
                            </Collapsible>
                        ))
                    ) : (
                         <div className="text-center py-10">
                            <p className="text-muted-foreground">Aucune recette trouvée.</p>
                            {!isReadOnly && <p className="text-sm text-muted-foreground">Commencez par créer votre première recette !</p>}
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
