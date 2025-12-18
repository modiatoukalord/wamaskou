
'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlusCircle, ArrowLeft, MoreHorizontal, Trash2, Edit, AlertTriangle, Save } from "lucide-react";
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
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useFirebase, useCollection, useMemoFirebase, useUser, useDoc } from "@/firebase";
import { collection, doc, query, where, writeBatch } from "firebase/firestore";
import { addDocumentNonBlocking, deleteDocumentNonBlocking, updateDocumentNonBlocking, setDocumentNonBlocking } from "@/firebase/non-blocking-updates";
import type { Product, PointOfSale, InventoryItem, Role, RolePermissions } from "@/lib/types";
import { resetAllData } from '@/lib/reset-data';
import { useToast } from '@/hooks/use-toast';
import { useUserPermissions } from '@/lib/permissions';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';

const allNavItems = [
  { href: '/pos', label: 'Points de Vente' },
  { href: '/inventory', label: 'Inventaire' },
  { href: '/production', label: 'Production' },
  { href: '/distribution', label: 'Distribution' },
  { href: '/procurement', label: 'Charges opérationnelles' },
  { href: '/staff', label: 'Personnel' },
  { href: '/schedule', label: 'Planning'},
  { href: '/reports', label: 'Rapports' },
  { href: '/cashflow', label: 'Flux de Trésorerie' },
  { href: '/payroll', label: 'Paie' },
  { href: '/settings', label: 'Paramètres' },
];


function PermissionsEditor({ role, permissions, onPermissionsChange }: { role: Role, permissions: Set<string>, onPermissionsChange: (newPermissions: Set<string>) => void }) {
    const handleCheckboxChange = (route: string, checked: boolean) => {
        const newPermissions = new Set(permissions);
        if (checked) {
            newPermissions.add(route);
        } else {
            newPermissions.delete(route);
        }
        onPermissionsChange(newPermissions);
    };

    return (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {allNavItems.map(item => (
                <div key={item.href} className="flex items-center space-x-2">
                    <Checkbox
                        id={`${role}-${item.href}`}
                        checked={permissions.has(item.href)}
                        onCheckedChange={(checked) => handleCheckboxChange(item.href, !!checked)}
                    />
                    <label
                        htmlFor={`${role}-${item.href}`}
                        className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                    >
                        {item.label}
                    </label>
                </div>
            ))}
        </div>
    );
}


export default function SettingsPage() {
    const { firestore } = useFirebase();
    const { user, isUserLoading } = useUser();
    const { toast } = useToast();
    
    // Products
    const productsQuery = useMemoFirebase(() => firestore ? collection(firestore, 'products') : null, [firestore]);
    const { data: productsData, isLoading: isLoadingProducts } = useCollection<Product>(productsQuery);
    const [isProductDialogOpen, setIsProductDialogOpen] = useState(false);
    const [editingProduct, setEditingProduct] = useState<Product | null>(null);
    const [newProduct, setNewProduct] = useState({ name: '', category: '', price: '' });

    // Points of Sale
    const posQuery = useMemoFirebase(() => firestore ? collection(firestore, 'pointsOfSale') : null, [firestore]);
    const { data: posData, isLoading: isLoadingPos } = useCollection<PointOfSale>(posQuery);
    const [isPosDialogOpen, setIsPosDialogOpen] = useState(false);
    const [editingPos, setEditingPos] = useState<PointOfSale | null>(null);
    const [newPos, setNewPos] = useState({ name: '', location: '' });

    // Ingredients
    const ingredientsQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'inventoryItems'), where('type', '==', 'Ingredient')) : null, [firestore]);
    const { data: ingredientsData, isLoading: isLoadingIngredients } = useCollection<InventoryItem>(ingredientsQuery);
    const [isIngredientDialogOpen, setIsIngredientDialogOpen] = useState(false);
    const [editingIngredient, setEditingIngredient] = useState<InventoryItem | null>(null);
    const [newIngredient, setNewIngredient] = useState({ name: '', unit: '', criticalThreshold: '' });

    // Permissions
    const userDocRef = useMemoFirebase(() => (firestore && user) ? doc(firestore, 'employees', user.uid) : null, [firestore, user]);
    const { data: currentUserData, isLoading: isCurrentUserLoading } = useDoc<StaffMember>(userDocRef);
    const isManager = currentUserData?.role === 'Manager';

    const rolesQuery = useMemoFirebase(() => firestore ? collection(firestore, 'roles') : null, [firestore]);
    const { data: rolesData, isLoading: isLoadingRoles } = useCollection<RolePermissions>(rolesQuery);
    const [editablePermissions, setEditablePermissions] = useState<Map<Role, Set<string>>>(new Map());

    useEffect(() => {
        if (rolesData) {
            const newMap = new Map<Role, Set<string>>();
            rolesData.forEach(role => {
                newMap.set(role.id as Role, new Set(role.allowedRoutes));
            });
            setEditablePermissions(newMap);
        }
    }, [rolesData]);

    const handlePermissionsChange = (role: Role, newPermissions: Set<string>) => {
        setEditablePermissions(prev => new Map(prev).set(role, newPermissions));
    };

    const handleSavePermissions = () => {
        if (!firestore) return;
        const batch = writeBatch(firestore);
        editablePermissions.forEach((routes, role) => {
            const roleDocRef = doc(firestore, 'roles', role);
            batch.set(roleDocRef, { allowedRoutes: Array.from(routes) });
        });
        batch.commit()
            .then(() => toast({ title: 'Succès', description: 'Les permissions ont été mises à jour.' }))
            .catch(err => toast({ variant: 'destructive', title: 'Erreur', description: `Impossible de sauvegarder les permissions: ${err.message}` }));
    };



    // Handlers for Products
    const handleProductInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { id, value } = e.target;
        setNewProduct(prev => ({ ...prev, [id]: value }));
    };

    const handleSaveProduct = () => {
        if (!firestore) return;
        if (!newProduct.name || !newProduct.price) {
            alert("Le nom et le prix du produit sont requis.");
            return;
        }

        const productData = {
            ...newProduct,
            price: parseFloat(newProduct.price)
        };

        if (editingProduct) {
            updateDocumentNonBlocking(doc(firestore, 'products', editingProduct.id), productData);
        } else {
            addDocumentNonBlocking(collection(firestore, 'products'), productData);
        }
        
        setIsProductDialogOpen(false);
        setEditingProduct(null);
        setNewProduct({ name: '', category: '', price: '' });
    };

    const handleEditProduct = (product: Product) => {
        setEditingProduct(product);
        setNewProduct({ name: product.name, category: product.category || '', price: String(product.price) });
        setIsProductDialogOpen(true);
    };

    const handleDeleteProduct = (productId: string) => {
        if (!firestore) return;
        if (confirm("Êtes-vous sûr de vouloir supprimer ce produit ?")) {
            deleteDocumentNonBlocking(doc(firestore, 'products', productId));
        }
    };
    
    // Handlers for Points of Sale
    const handlePosInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { id, value } = e.target;
        setNewPos(prev => ({ ...prev, [id]: value }));
    };

    const handleSavePos = () => {
        if (!firestore) return;
        if (!newPos.name || !newPos.location) {
            alert("Le nom et l'emplacement sont requis.");
            return;
        }

        if (editingPos) {
            updateDocumentNonBlocking(doc(firestore, 'pointsOfSale', editingPos.id), newPos);
        } else {
            addDocumentNonBlocking(collection(firestore, 'pointsOfSale'), newPos);
        }

        setIsPosDialogOpen(false);
        setEditingPos(null);
        setNewPos({ name: '', location: '' });
    };
    
    const handleEditPos = (pos: PointOfSale) => {
        setEditingPos(pos);
        setNewPos({ name: pos.name, location: pos.location });
        setIsPosDialogOpen(true);
    };

    const handleDeletePos = (posId: string) => {
        if (!firestore) return;
        if (confirm("Êtes-vous sûr de vouloir supprimer ce point de vente ?")) {
            deleteDocumentNonBlocking(doc(firestore, 'pointsOfSale', posId));
        }
    };

    // Handlers for Ingredients
    const handleIngredientInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { id, value } = e.target;
        setNewIngredient(prev => ({ ...prev, [id]: value }));
    };

    const handleSaveIngredient = () => {
        if (!firestore) return;
        if (!newIngredient.name || !newIngredient.unit) {
            alert("Le nom et l'unité de l'ingrédient sont requis.");
            return;
        }

        const ingredientData = {
            name: newIngredient.name,
            unit: newIngredient.unit,
            criticalThreshold: parseFloat(newIngredient.criticalThreshold) || 0,
            type: 'Ingredient' as const,
            quantity: 0, // Initial quantity
        };
        
        if (editingIngredient) {
            updateDocumentNonBlocking(doc(firestore, 'inventoryItems', editingIngredient.id), {
                name: newIngredient.name,
                unit: newIngredient.unit,
                criticalThreshold: parseFloat(newIngredient.criticalThreshold) || 0,
            });
        } else {
            addDocumentNonBlocking(collection(firestore, 'inventoryItems'), ingredientData);
        }

        setIsIngredientDialogOpen(false);
        setEditingIngredient(null);
        setNewIngredient({ name: '', unit: '', criticalThreshold: '' });
    };

    const handleEditIngredient = (ingredient: InventoryItem) => {
        setEditingIngredient(ingredient);
        setNewIngredient({ name: ingredient.name, unit: ingredient.unit, criticalThreshold: String(ingredient.criticalThreshold || '') });
        setIsIngredientDialogOpen(true);
    };
    
    const handleDeleteIngredient = (ingredientId: string) => {
        if (!firestore) return;
        if (confirm("Êtes-vous sûr de vouloir supprimer cet ingrédient ?")) {
            deleteDocumentNonBlocking(doc(firestore, 'inventoryItems', ingredientId));
        }
    };

    const handleResetData = async () => {
        if (!firestore) {
            toast({
                variant: 'destructive',
                title: 'Erreur',
                description: 'La connexion à la base de données a échoué.',
            });
            return;
        }
        try {
            await resetAllData(firestore);
            toast({
                title: 'Succès',
                description: 'Toutes les données de test ont été réinitialisées.',
            });
        } catch (error) {
            console.error('Failed to reset data:', error);
            toast({
                variant: 'destructive',
                title: 'Erreur de réinitialisation',
                description: "Une erreur s'est produite lors de la suppression des données.",
            });
        }
    };


  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4">
          <Button asChild variant="outline" size="icon">
              <Link href="/">
                  <ArrowLeft className="h-4 w-4" />
                  <span className="sr-only">Retour</span>
              </Link>
          </Button>
          <h1 className="text-3xl font-headline font-bold tracking-tight">Paramètres</h1>
      </div>

       {isManager && (
            <Card>
                <CardHeader className="flex-row items-center justify-between">
                    <div>
                        <CardTitle className="font-headline">Gestion des Rôles et Permissions</CardTitle>
                        <CardDescription>Définissez les pages accessibles pour chaque rôle.</CardDescription>
                    </div>
                     <Button onClick={handleSavePermissions}>
                        <Save className="mr-2" />
                        Enregistrer les Permissions
                    </Button>
                </CardHeader>
                <CardContent className="space-y-6">
                    {isLoadingRoles ? <p>Chargement des rôles...</p> : (
                        Array.from(editablePermissions.keys()).filter(role => role !== 'Manager').map(role => (
                            <div key={role}>
                                <h3 className="font-semibold text-lg mb-3">{role}</h3>
                                <PermissionsEditor 
                                    role={role}
                                    permissions={editablePermissions.get(role) || new Set()}
                                    onPermissionsChange={(newPermissions) => handlePermissionsChange(role, newPermissions)}
                                />
                            </div>
                        ))
                    )}
                </CardContent>
            </Card>
        )}


        {/* Products Management */}
        <Card>
            <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle className="font-headline">Gestion des Produits</CardTitle>
                    <CardDescription>Ajoutez, modifiez ou supprimez les produits que vous vendez.</CardDescription>
                </div>
                <Dialog open={isProductDialogOpen} onOpenChange={(open) => {
                    setIsProductDialogOpen(open);
                    if (!open) {
                        setEditingProduct(null);
                        setNewProduct({ name: '', category: '', price: '' });
                    }
                }}>
                    <DialogTrigger asChild>
                        <Button>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Nouveau Produit
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle className="font-headline">{editingProduct ? 'Modifier' : 'Ajouter'} un produit</DialogTitle>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="name" className="text-right">Nom</Label>
                                <Input id="name" value={newProduct.name} onChange={handleProductInputChange} className="col-span-3" />
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="category" className="text-right">Catégorie</Label>
                                <Input id="category" value={newProduct.category} onChange={handleProductInputChange} className="col-span-3" />
                            </div>
                             <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="price" className="text-right">Prix</Label>
                                <Input id="price" type="number" value={newProduct.price} onChange={handleProductInputChange} className="col-span-3" />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button onClick={handleSaveProduct}>Enregistrer</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Nom</TableHead>
                            <TableHead>Catégorie</TableHead>
                            <TableHead className="text-right">Prix</TableHead>
                            <TableHead className="w-[50px]"></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoadingProducts && <TableRow><TableCell colSpan={4} className="text-center">Chargement...</TableCell></TableRow>}
                        {productsData?.map((product) => (
                        <TableRow key={product.id}>
                            <TableCell className="font-medium">{product.name}</TableCell>
                            <TableCell>{product.category}</TableCell>
                            <TableCell className="text-right">{product.price.toFixed(2)} Fcfa</TableCell>
                            <TableCell className="text-right">
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="icon" disabled={!isManager}><MoreHorizontal /></Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent>
                                        <DropdownMenuItem onClick={() => handleEditProduct(product)}><Edit className="mr-2 h-4 w-4" /> Modifier</DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => handleDeleteProduct(product.id)} className="text-destructive"><Trash2 className="mr-2 h-4 w-4" /> Supprimer</DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </TableCell>
                        </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>

         {/* Ingredients Management */}
        <Card>
            <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle className="font-headline">Gestion des Ingrédients</CardTitle>
                    <CardDescription>Ajoutez des ingrédients et définissez leurs seuils de stock critiques.</CardDescription>
                </div>
                <Dialog open={isIngredientDialogOpen} onOpenChange={(open) => {
                    setIsIngredientDialogOpen(open);
                    if (!open) {
                        setEditingIngredient(null);
                        setNewIngredient({ name: '', unit: '', criticalThreshold: '' });
                    }
                }}>
                    <DialogTrigger asChild>
                        <Button>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Nouvel Ingrédient
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle className="font-headline">{editingIngredient ? 'Modifier' : 'Ajouter'} un ingrédient</DialogTitle>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="name" className="text-right">Nom</Label>
                                <Input id="name" value={newIngredient.name} onChange={handleIngredientInputChange} className="col-span-3" />
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="unit" className="text-right">Unité</Label>
                                <Input id="unit" value={newIngredient.unit} placeholder="ex: kg, litre, pièce" onChange={handleIngredientInputChange} className="col-span-3" />
                            </div>
                             <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="criticalThreshold" className="text-right">Seuil Critique</Label>
                                <Input id="criticalThreshold" type="number" placeholder="ex: 10" value={newIngredient.criticalThreshold} onChange={handleIngredientInputChange} className="col-span-3" />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button onClick={handleSaveIngredient}>Enregistrer</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Nom</TableHead>
                            <TableHead>Unité</TableHead>
                            <TableHead className="text-right">Seuil Critique</TableHead>
                            <TableHead className="w-[50px]"></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoadingIngredients && <TableRow><TableCell colSpan={4} className="text-center">Chargement...</TableCell></TableRow>}
                        {ingredientsData?.map((ingredient) => (
                        <TableRow key={ingredient.id}>
                            <TableCell className="font-medium">{ingredient.name}</TableCell>
                            <TableCell>{ingredient.unit}</TableCell>
                            <TableCell className="text-right">{ingredient.criticalThreshold || 'N/A'}</TableCell>
                            <TableCell className="text-right">
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="icon" disabled={!isManager}><MoreHorizontal /></Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent>
                                        <DropdownMenuItem onClick={() => handleEditIngredient(ingredient)}><Edit className="mr-2 h-4 w-4" /> Modifier</DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => handleDeleteIngredient(ingredient.id)} className="text-destructive"><Trash2 className="mr-2 h-4 w-4" /> Supprimer</DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </TableCell>
                        </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>


        {/* Points of Sale Management */}
        <Card>
            <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle className="font-headline">Gestion des Points de Vente</CardTitle>
                    <CardDescription>Ajoutez ou modifiez vos points de vente.</CardDescription>
                </div>
                 <Dialog open={isPosDialogOpen} onOpenChange={(open) => {
                    setIsPosDialogOpen(open);
                    if (!open) {
                        setEditingPos(null);
                        setNewPos({ name: '', location: '' });
                    }
                 }}>
                    <DialogTrigger asChild>
                        <Button>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Nouveau PdV
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle className="font-headline">{editingPos ? 'Modifier' : 'Ajouter'} un Point de Vente</DialogTitle>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="name" className="text-right">Nom</Label>
                                <Input id="name" value={newPos.name} onChange={handlePosInputChange} className="col-span-3" />
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="location" className="text-right">Emplacement</Label>
                                <Input id="location" value={newPos.location} onChange={handlePosInputChange} className="col-span-3" />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button onClick={handleSavePos}>Enregistrer</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </CardHeader>
            <CardContent>
                 <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Nom</TableHead>
                            <TableHead>Emplacement</TableHead>
                            <TableHead className="w-[50px]"></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                         {isLoadingPos && <TableRow><TableCell colSpan={3} className="text-center">Chargement...</TableCell></TableRow>}
                         {posData?.map((pos) => (
                        <TableRow key={pos.id}>
                            <TableCell className="font-medium">{pos.name}</TableCell>
                            <TableCell>{pos.location}</TableCell>
                            <TableCell className="text-right">
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="icon" disabled={!isManager}><MoreHorizontal /></Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent>
                                        <DropdownMenuItem onClick={() => handleEditPos(pos)}><Edit className="mr-2 h-4 w-4" /> Modifier</DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => handleDeletePos(pos.id)} className="text-destructive"><Trash2 className="mr-2 h-4 w-4" /> Supprimer</DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </TableCell>
                        </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>

        {isManager && (
             <Card className="border-destructive">
                <CardHeader>
                    <CardTitle className="text-destructive flex items-center gap-2">
                        <AlertTriangle/>
                        Zone de Danger
                    </CardTitle>
                    <CardDescription>
                        Ces actions sont irréversibles et supprimeront des données de manière permanente.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                     <AlertDialog>
                        <AlertDialogTrigger asChild>
                             <Button variant="destructive">Réinitialiser Toutes les Données</Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                            <AlertDialogTitle>Êtes-vous absolument sûr ?</AlertDialogTitle>
                            <AlertDialogDescription>
                                Cette action est irréversible. Toutes les données transactionnelles (ventes, dépenses, productions, etc.) seront définitivement supprimées. Seuls les employés, produits, points de vente et ingrédients seront conservés.
                            </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                            <AlertDialogCancel>Annuler</AlertDialogCancel>
                            <AlertDialogAction onClick={handleResetData}>Oui, tout supprimer</AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </CardContent>
            </Card>
        )}
    </div>
  );
}
