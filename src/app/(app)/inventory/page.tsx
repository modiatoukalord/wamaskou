'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Edit, Check, ChevronDown, History, ArrowUp, ArrowDown, AlertTriangle } from "lucide-react";
import type { InventoryItem, InventoryLog } from "@/lib/types";
import Link from "next/link";
import React, { useState, useEffect, useMemo } from "react";

import { Input } from "@/components/ui/input"
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useCollection, useFirebase, useMemoFirebase, initiateAnonymousSignIn } from '@/firebase';
import { collection, doc, writeBatch, addDoc } from 'firebase/firestore';


function InventoryTable({ items, isInventoryMode, onQuantityChange, inventoryLogs }: { items: InventoryItem[], isInventoryMode: boolean, onQuantityChange: (itemId: string, newQuantity: number) => void, inventoryLogs: InventoryLog[] | null }) {
    const [openItemId, setOpenItemId] = useState<string | null>(null);
    
    const getStockLevel = (item: InventoryItem) => {
        if (item.quantity === 0) return { text: 'En Rupture', variant: 'destructive' as const };
        if (item.criticalThreshold && item.quantity <= item.criticalThreshold) return { text: 'Stock Faible', variant: 'secondary' as const };
        return { text: 'En Stock', variant: 'default' as const };
    }

    const getItemHistory = (itemId: string) => {
        if (!inventoryLogs) return [];
        const sortedLogs = inventoryLogs
            .map(log => ({
                date: log.date,
                itemLog: log.items.find(item => item.itemId === itemId)
            }))
            .filter(entry => entry.itemLog)
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        return sortedLogs.map((log, index) => {
            const previousLog = sortedLogs[index + 1];
            const previousQuantity = previousLog ? previousLog.itemLog!.quantity : null;
            const currentQuantity = log.itemLog!.quantity;
            const difference = previousQuantity !== null ? currentQuantity - previousQuantity : null;
            return {
                ...log,
                previousQuantity,
                difference,
            };
        });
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
                                        {getItemHistory(item.id).length > 0 ? (
                                            <Table>
                                                <TableHeader>
                                                    <TableRow>
                                                        <TableHead className="pl-4">Date</TableHead>
                                                        <TableHead className="text-right">Qté Précédente</TableHead>
                                                        <TableHead className="text-right">Qté Enregistrée</TableHead>
                                                        <TableHead className="text-right pr-4">Écart</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {getItemHistory(item.id).map((log, index) => (
                                                        <TableRow key={index} className="border-b-0">
                                                            <TableCell className="pl-4">{format(new Date(log.date), 'dd MMMM yyyy', { locale: fr })}</TableCell>
                                                            <TableCell className="text-right text-muted-foreground">{log.previousQuantity !== null ? `${log.previousQuantity} ${log.itemLog!.unit}` : 'N/A'}</TableCell>
                                                            <TableCell className="text-right font-medium">{log.itemLog!.quantity} {log.itemLog!.unit}</TableCell>
                                                            <TableCell className={cn("text-right pr-4 flex items-center justify-end gap-1",
                                                                log.difference && log.difference > 0 ? 'text-green-600' : 'text-destructive'
                                                            )}>
                                                                {log.difference !== null ? (
                                                                    <>
                                                                        {log.difference > 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
                                                                        {log.difference}
                                                                    </>
                                                                ) : 'N/A'}
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        ) : (
                                            <p className="text-center text-muted-foreground p-4">Aucun historique pour cet article.</p>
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
    const { firestore, user, auth, isUserLoading } = useFirebase();

    useEffect(() => {
        if (!isUserLoading && !user) {
            initiateAnonymousSignIn(auth);
        }
    }, [isUserLoading, user, auth]);

    const inventoryQuery = useMemoFirebase(() => firestore ? collection(firestore, 'inventoryItems') : null, [firestore]);
    const { data: inventoryData, isLoading: isInventoryLoading } = useCollection<InventoryItem>(inventoryQuery);
    
    const logsQuery = useMemoFirebase(() => firestore ? collection(firestore, 'inventoryLogs') : null, [firestore]);
    const { data: inventoryLogsData } = useCollection<InventoryLog>(logsQuery);

    const [localInventory, setLocalInventory] = useState<InventoryItem[]>([]);
    const [isInventoryMode, setIsInventoryMode] = useState(false);
    const [showAlertsOnly, setShowAlertsOnly] = useState(false);
    
    useEffect(() => {
        if (inventoryData) {
            const sortedIngredients = inventoryData
                .filter(item => item.type === 'Ingredient')
                .sort((a,b) => a.name.localeCompare(b.name));
            setLocalInventory(sortedIngredients);
        }
    }, [inventoryData]);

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
            
            // 1. Update quantities in inventoryItems
            localInventory.forEach(item => {
                const docRef = doc(firestore, "inventoryItems", item.id);
                batch.update(docRef, { quantity: item.quantity });
            });
            
            // 2. Create a new log entry in inventoryLogs
            const newLog: Omit<InventoryLog, 'id'> = {
                date: new Date().toISOString(),
                items: localInventory.map(item => ({
                    itemId: item.id,
                    itemName: item.name,
                    quantity: item.quantity,
                    unit: item.unit
                }))
            };
            const logsCollection = collection(firestore, "inventoryLogs");
            
            try {
                await batch.commit(); // Commit quantity updates
                await addDoc(logsCollection, newLog); // Add the new log entry
            } catch (error) {
                 console.error("Failed to save inventory and log: ", error);
                 // TODO: Add user-facing error message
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
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Button asChild variant="outline" size="icon">
                        <Link href="/">
                            <ArrowLeft className="h-4 w-4" />
                            <span className="sr-only">Retour</span>
                        </Link>
                    </Button>
                    <h1 className="text-3xl font-headline font-bold tracking-tight">Inventaire des Ingrédients</h1>
                </div>
                 <div className="flex items-center gap-2">
                    <Button 
                        variant={showAlertsOnly ? 'destructive' : 'outline'} 
                        onClick={() => setShowAlertsOnly(!showAlertsOnly)}
                        disabled={isInventoryMode}
                    >
                        <AlertTriangle className="mr-2 h-4 w-4" />
                        Alertes Stock
                    </Button>
                    <Button variant={isInventoryMode ? "default" : "outline"} onClick={handleToggleInventoryMode} disabled={isInventoryLoading || !user}>
                        {isInventoryMode ? <Check className="mr-2 h-4 w-4" /> : <Edit className="mr-2 h-4 w-4" />}
                        {isInventoryMode ? "Terminer l'inventaire" : "Faire l'inventaire"}
                    </Button>
                </div>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="font-headline">Stock Actuel des Ingrédients</CardTitle>
                    <CardDescription>Cliquez sur "Faire l'inventaire" pour modifier les quantités. Utilisez l'icône d'historique pour voir les relevés précédents pour chaque article.</CardDescription>
                </CardHeader>
                <CardContent>
                    {isInventoryLoading ? (
                        <p className="text-center text-muted-foreground">Chargement...</p>
                    ) : (
                        <InventoryTable 
                            items={ingredientsToDisplay} 
                            isInventoryMode={isInventoryMode}
                            onQuantityChange={handleQuantityChange}
                            inventoryLogs={inventoryLogsData}
                        />
                    )}
                     {!isInventoryLoading && ingredientsToDisplay.length === 0 && (
                        <div className="text-center p-10 text-muted-foreground">
                            {showAlertsOnly ? (
                                <p>Aucun ingrédient en alerte de stock.</p>
                            ) : (
                                <>
                                    <p>Aucun ingrédient trouvé.</p>
                                    <Button variant="link" asChild><Link href="/settings">Commencez par ajouter des ingrédients dans les paramètres.</Link></Button>
                                </>
                            )}
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
