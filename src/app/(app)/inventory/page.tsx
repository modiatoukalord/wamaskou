'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { inventoryData, inventoryLogsData } from "@/lib/data";
import { PlusCircle, ArrowLeft, Edit, Check, ChevronDown, History, ArrowUp, ArrowDown } from "lucide-react";
import type { InventoryItem } from "@/lib/types";
import Link from "next/link";
import React, { useState } from "react";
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
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { cn } from "@/lib/utils";

function InventoryTable({ items, isInventoryMode, onQuantityChange }: { items: InventoryItem[], isInventoryMode: boolean, onQuantityChange: (itemId: string, newQuantity: number) => void }) {
    const stockLevelText = {
        'In Stock': 'En Stock',
        'Low Stock': 'Stock Faible',
        'Out of Stock': 'En Rupture'
    };

    const getItemHistory = (itemId: string) => {
        const sortedLogs = inventoryLogsData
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
                {items.map((item) => (
                    <Collapsible asChild key={item.id}>
                        <>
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
                                    <Badge variant={item.stockLevel === 'In Stock' ? 'default' : item.stockLevel === 'Low Stock' ? 'secondary' : 'destructive'}
                                        className="capitalize">
                                        {stockLevelText[item.stockLevel]}
                                    </Badge>
                                </TableCell>
                                <TableCell className="text-center">
                                    <CollapsibleTrigger asChild>
                                        <Button variant="ghost" size="sm" className="group">
                                            <History className="h-4 w-4 mr-1" />
                                            Voir
                                            <ChevronDown className="h-4 w-4 ml-1 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                                        </Button>
                                    </CollapsibleTrigger>
                                </TableCell>
                            </TableRow>
                            <CollapsibleContent asChild>
                                <tr className="bg-muted/50">
                                    <TableCell colSpan={5} className="p-0">
                                        <div className="p-4">
                                            <h4 className="font-semibold mb-2 px-2">Historique pour : {item.name}</h4>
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
                                                        <TableRow key={index}>
                                                            <TableCell className="pl-4">{format(new Date(log.date), 'dd MMMM yyyy', { locale: fr })}</TableCell>
                                                            <TableCell className="text-right text-muted-foreground">{log.previousQuantity !== null ? `${log.previousQuantity} ${log.itemLog!.unit}`: 'N/A'}</TableCell>
                                                            <TableCell className="text-right font-medium">{log.itemLog!.quantity} {log.itemLog!.unit}</TableCell>
                                                            <TableCell className={cn("text-right pr-4 flex items-center justify-end gap-1", 
                                                                log.difference && log.difference > 0 ? 'text-green-600' : 'text-destructive'
                                                            )}>
                                                                {log.difference !== null ? (
                                                                    <>
                                                                        {log.difference > 0 ? <ArrowUp className="h-3 w-3"/> : <ArrowDown className="h-3 w-3"/>}
                                                                        {log.difference}
                                                                    </>
                                                                ) : 'N/A'}
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        </div>
                                    </TableCell>
                                </tr>
                            </CollapsibleContent>
                        </>
                    </Collapsible>
                ))}
            </TableBody>
        </Table>
    );
}


export default function InventoryPage() {
    const [ingredients, setIngredients] = useState<InventoryItem[]>(inventoryData.filter(item => item.type === 'Ingredient'));
    const [isInventoryMode, setIsInventoryMode] = useState(false);

    const handleQuantityChange = (itemId: string, newQuantity: number) => {
        setIngredients(currentIngredients =>
            currentIngredients.map(item =>
                item.id === itemId ? { ...item, quantity: newQuantity } : item
            )
        );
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
                    <h1 className="text-3xl font-headline font-bold tracking-tight">Inventaire des Ingrédients</h1>
                </div>
                 <div className="flex items-center gap-2">
                    <Button variant={isInventoryMode ? "default" : "outline"} onClick={() => setIsInventoryMode(!isInventoryMode)}>
                        {isInventoryMode ? <Check className="mr-2 h-4 w-4" /> : <Edit className="mr-2 h-4 w-4" />}
                        {isInventoryMode ? "Terminer l'inventaire" : "Faire l'inventaire"}
                    </Button>
                    <Dialog>
                        <DialogTrigger asChild>
                            <Button>
                                <PlusCircle className="mr-2 h-4 w-4" />
                                Ajouter un article
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[425px]">
                            <DialogHeader>
                                <DialogTitle className="font-headline">Ajouter un nouvel ingrédient</DialogTitle>
                                <DialogDescription>
                                    Remplissez les informations pour ajouter un nouvel ingrédient à votre inventaire.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="grid gap-4 py-4">
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="name" className="text-right">Nom</Label>
                                    <Input id="name" placeholder="ex: Farine" className="col-span-3" />
                                </div>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="quantity" className="text-right">Quantité</Label>
                                    <Input id="quantity" type="number" placeholder="0" className="col-span-3" />
                                </div>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="unit" className="text-right">Unité</Label>
                                    <Input id="unit" placeholder="ex: kg, litre, pcs" className="col-span-3" />
                                </div>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="stockLevel" className="text-right">Niveau</Label>
                                    <Select>
                                        <SelectTrigger className="col-span-3">
                                            <SelectValue placeholder="Sélectionnez un niveau" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="In Stock">En Stock</SelectItem>
                                            <SelectItem value="Low Stock">Stock Faible</SelectItem>
                                            <SelectItem value="Out of Stock">En Rupture</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                            <DialogFooter>
                                <Button type="submit">Enregistrer l'article</Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="font-headline">Stock Actuel des Ingrédients</CardTitle>
                    <CardDescription>Cliquez sur "Faire l'inventaire" pour modifier les quantités. Utilisez l'icône d'historique pour voir les relevés précédents pour chaque article.</CardDescription>
                </CardHeader>
                <CardContent>
                    <InventoryTable 
                        items={ingredients} 
                        isInventoryMode={isInventoryMode}
                        onQuantityChange={handleQuantityChange}
                    />
                </CardContent>
            </Card>
        </div>
    );
}
