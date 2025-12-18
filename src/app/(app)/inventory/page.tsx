
'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Edit, Check, ChevronDown, History, ArrowUp, ArrowDown, AlertTriangle } from "lucide-react";
import type { InventoryItem, InventoryLog, InventoryMovement } from "@/lib/types";
import Link from "next/link";
import React, { useState, useEffect, useMemo } from "react";

import { Input } from "@/components/ui/input"
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, doc, writeBatch, addDoc, query, where, orderBy } from 'firebase/firestore';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useUserPermissions } from "@/lib/permissions";


function InventoryTable({ items, isInventoryMode, onQuantityChange, inventoryMovements }: { items: InventoryItem[], isInventoryMode: boolean, onQuantityChange: (itemId: string, newQuantity: number) => void, inventoryMovements: InventoryMovement[] | null }) {
    const [openItemId, setOpenItemId] = useState<string | null>(null);
    
    const getStockLevel = (item: InventoryItem) => {
        if (item.quantity === 0) return { text: 'En Rupture', variant: 'destructive' as const };
        if (item.criticalThreshold && item.quantity <= item.criticalThreshold) return { text: 'Stock Faible', variant: 'secondary' as const };
        return { text: 'En Stock', variant: 'default' as const };
    }

    const getItemHistory = (itemId: string) => {
        if (!inventoryMovements) return [];
        return inventoryMovements
            .filter(mov => mov.itemId === itemId)
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    };

    if (!items) {
        return <div className="text-center p-4">Chargement de l'inventaire...</div>;
    }

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Nom de l'article</TableHead>
                    <TableHead>Quantité</TableHead>
                    <TableHead>Unité</TableHead>
                    <TableHead className="text-center">Niveau de stock</TableHead>
                    <TableHead className="text-center w-[120px]">Historique</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {items.map((item) => {
                    const stockLevel = getStockLevel(item);
                    const isOpen = openItemId === item.id;
                    const itemHistory = getItemHistory(item.id);
                    return (
                    <React.Fragment key={item.id}>
                        <TableRow>
                            <TableCell className="font-medium">{item.name}</TableCell>
                            <TableCell>
                                {isInventoryMode ? (
                                    <Input
                                        type="number"
                                        defaultValue={item.quantity}
                                        onChange={(e) => onQuantityChange(item.id, parseInt(e.target.value, 10) || 0)}
                                        className="w-24"
                                    />
                                ) : (
                                    item.quantity
                                )}
                            </TableCell>
                            <TableCell>{item.unit}</TableCell>
                            <TableCell className="text-center">
                                <Badge variant={stockLevel.variant}
                                    className="capitalize">
                                    {stockLevel.text}
                                </Badge>
                            </TableCell>
                            <TableCell className="text-center">
                                <Button variant="ghost" size="sm" className="group" onClick={() => setOpenItemId(isOpen ? null : item.id)}>
                                    <History className="h-4 w-4 mr-1" />
                                    Voir
                                    <ChevronDown className={cn("h-4 w-4 ml-1 transition-transform duration-200", isOpen && "rotate-180")} />
                                </Button>
                            </TableCell>
                        </TableRow>
                        {isOpen && (
                            <TableRow className="bg-muted/50">
                                <TableCell colSpan={5} className="p-0">
                                    <div className="p-4">
                                        <h4 className="font-semibold mb-2 px-2">Historique pour : {item.name}</h4>
                                        {itemHistory.length > 0 ? (
                                            <Table>
                                                <TableHeader>
                                                    <TableRow>
                                                        <TableHead className="pl-4">Date</TableHead>
                                                        <TableHead>Type</TableHead>
                                                        <TableHead className="text-right">Changement</TableHead>
                                                        <TableHead className="text-right pr-4">Nouveau Total</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {itemHistory.map((mov, index) => (
                                                        <TableRow key={index} className="border-b-0">
                                                            <TableCell className="pl-4">{format(new Date(mov.date), 'dd MMMM yyyy', { locale: fr })}</TableCell>
                                                            <TableCell><Badge variant="outline">{mov.type}</Badge></TableCell>
                                                            <TableCell className={cn("text-right flex items-center justify-end gap-1",
                                                                mov.quantityChange > 0 ? 'text-green-600' : 'text-destructive'
                                                            )}>
                                                                {mov.quantityChange > 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
                                                                {mov.quantityChange}
                                                            </TableCell>
                                                            <TableCell className="text-right pr-4 font-medium">{mov.newQuantity}</TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        ) : (
                                            <p className="text-center text-muted-foreground p-4">Aucun historique de mouvement pour cet article sur la période sélectionnée.</p>
                                        )}
                                    </div>
                                </TableCell>
                            </TableRow>
                        )}
                    </React.Fragment>
                    )
                })}
            </TableBody>
        </Table>
    );
}


export default function InventoryPage() {
    const { firestore } = useFirebase();
    const { userRole } = useUserPermissions();
    const isReadOnly = userRole === 'RAF';

    const inventoryQuery = useMemoFirebase(() => firestore ? collection(firestore, 'inventoryItems') : null, [firestore]);
    const { data: inventoryData, isLoading: isInventoryLoading } = useCollection<InventoryItem>(inventoryQuery);
    
    const movementsQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'inventoryMovements'), orderBy('date', 'desc')) : null, [firestore]);
    const { data: allMovementsData } = useCollection<InventoryMovement>(movementsQuery);

    const [localInventory, setLocalInventory] = useState<InventoryItem[]>([]);
    const [isInventoryMode, setIsInventoryMode] = useState(false);
    const [showAlertsOnly, setShowAlertsOnly] = useState(false);
    const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
    const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());

    useEffect(() => {
        if (inventoryData) {
            const sortedIngredients = inventoryData
                .filter(item => item.type === 'Ingredient')
                .sort((a,b) => a.name.localeCompare(b.name));
            setLocalInventory(sortedIngredients);
        }
    }, [inventoryData]);

    const inventoryMovementsData = useMemo(() => {
        if (!allMovementsData) return null;
        return allMovementsData.filter(mov => {
            const movDate = new Date(mov.date);
            return movDate.getMonth() === selectedMonth && movDate.getFullYear() === selectedYear;
        });
    }, [allMovementsData, selectedMonth, selectedYear]);

    const years = useMemo(() => {
        if (!allMovementsData) return [new Date().getFullYear()];
        return Array.from(new Set(allMovementsData.map(log => new Date(log.date).getFullYear()))).sort((a, b) => b - a);
    }, [allMovementsData]);

    const months = [
        { value: 0, label: "Janvier" }, { value: 1, label: "Février" }, { value: 2, label: "Mars" },
        { value: 3, label: "Avril" }, { value: 4, label: "Mai" }, { value: 5, label: "Juin" },
        { value: 6, label: "Juillet" }, { value: 7, label: "Août" }, { value: 8, label: "Septembre" },
        { value: 9, label: "Octobre" }, { value: 10, label: "Novembre" }, { value: 11, label: "Décembre" },
    ];


    const handleQuantityChange = (itemId: string, newQuantity: number) => {
        setLocalInventory(currentIngredients =>
            currentIngredients.map(item =>
                item.id === itemId ? { ...item, quantity: newQuantity } : item
            )
        );
    };

    const handleToggleInventoryMode = async () => {
        if (isInventoryMode && firestore) {
            // "Terminer l'inventaire" was clicked
            const batch = writeBatch(firestore);
            const inventoryDate = new Date().toISOString();
            
            localInventory.forEach(item => {
                const originalItem = inventoryData?.find(i => i.id === item.id);
                if (!originalItem) return;

                const quantityChange = item.quantity - originalItem.quantity;
                
                // 1. Update quantities in inventoryItems
                const docRef = doc(firestore, "inventoryItems", item.id);
                batch.update(docRef, { quantity: item.quantity });
                
                // 2. Create a new movement log entry
                if (quantityChange !== 0) {
                     const movementDocRef = doc(collection(firestore, 'inventoryMovements'));
                     const movementData: Omit<InventoryMovement, 'id'> = {
                        date: inventoryDate,
                        itemId: item.id,
                        itemName: item.name,
                        type: 'Relevé',
                        quantityChange: quantityChange,
                        newQuantity: item.quantity
                    };
                    batch.set(movementDocRef, movementData);
                }
            });
            
            try {
                await batch.commit();
            } catch (error) {
                 console.error("Failed to save inventory and log: ", error);
            }

        } else if (!isInventoryMode && inventoryData) {
            // "Faire l'inventaire" was clicked
             const sortedIngredients = inventoryData
                .filter(item => item.type === 'Ingredient')
                .sort((a,b) => a.name.localeCompare(b.name));
            setLocalInventory(sortedIngredients);
        }
        setIsInventoryMode(!isInventoryMode);
    };

    const ingredientsToDisplay = useMemo(() => {
        const allIngredients = isInventoryMode ? localInventory : (inventoryData?.filter(item => item.type === 'Ingredient').sort((a, b) => a.name.localeCompare(b.name)) || []);
        
        if (showAlertsOnly) {
            return allIngredients.filter(item => item.quantity === 0 || (item.criticalThreshold && item.quantity <= item.criticalThreshold));
        }
        
        return allIngredients;
    }, [isInventoryMode, localInventory, inventoryData, showAlertsOnly]);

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
                    <h1 className="text-3xl font-headline font-bold tracking-tight">Inventaire des Ingrédients</h1>
                </div>
                 <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
                    <Button 
                        variant={showAlertsOnly ? 'destructive' : 'outline'} 
                        onClick={() => setShowAlertsOnly(!showAlertsOnly)}
                        disabled={isInventoryMode}
                    >
                        <AlertTriangle className="mr-2 h-4 w-4" />
                        Alertes Stock
                    </Button>
                    {!isReadOnly && (
                        <Button variant={isInventoryMode ? "default" : "outline"} onClick={handleToggleInventoryMode} disabled={isInventoryLoading}>
                            {isInventoryMode ? <Check className="mr-2 h-4 w-4" /> : <Edit className="mr-2 h-4 w-4" />}
                            {isInventoryMode ? "Terminer l'inventaire" : "Faire l'inventaire"}
                        </Button>
                    )}
                </div>
            </div>

            <Card>
                <CardHeader>
                    <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                        <div>
                            <CardTitle className="font-headline">Stock Actuel des Ingrédients</CardTitle>
                            <CardDescription>
                                {isReadOnly 
                                    ? "Consultez l'état actuel des stocks. L'historique est filtré par la période."
                                    : "Cliquez sur \"Faire l'inventaire\" pour modifier les quantités. L'historique est filtré par la période sélectionnée."
                                }
                            </CardDescription>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                           <Select value={String(selectedMonth)} onValueChange={(value) => setSelectedMonth(Number(value))}>
                                <SelectTrigger className="w-full sm:w-[150px]">
                                    <SelectValue placeholder="Mois" />
                                </SelectTrigger>
                                <SelectContent>
                                    {months.map(month => (
                                        <SelectItem key={month.value} value={String(month.value)}>{month.label}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                             <Select value={String(selectedYear)} onValueChange={(value) => setSelectedYear(Number(value))}>
                                <SelectTrigger className="w-full sm:w-[100px]">
                                    <SelectValue placeholder="Année" />
                                </SelectTrigger>
                                <SelectContent>
                                    {years.map(year => (
                                        <SelectItem key={year} value={String(year)}>{year}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    {isInventoryLoading ? (
                        <p className="text-center text-muted-foreground">Chargement...</p>
                    ) : (
                        <InventoryTable 
                            items={ingredientsToDisplay} 
                            isInventoryMode={isInventoryMode && !isReadOnly}
                            onQuantityChange={handleQuantityChange}
                            inventoryMovements={inventoryMovementsData}
                        />
                    )}
                     {!isInventoryLoading && ingredientsToDisplay.length === 0 && (
                        <div className="text-center p-10 text-muted-foreground">
                            {showAlertsOnly ? (
                                <p>Aucun ingrédient en alerte de stock.</p>
                            ) : (
                                <>
                                    <p>Aucun ingrédient trouvé.</p>
                                    {!isReadOnly && <Button variant="link" asChild><Link href="/settings">Commencez par ajouter des ingrédients dans les paramètres.</Link></Button>}
                                </>
                            )}
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
