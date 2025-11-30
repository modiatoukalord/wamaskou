'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { inventoryData } from "@/lib/data";
import { PlusCircle, ArrowLeft } from "lucide-react";
import type { InventoryItem } from "@/lib/types";
import Link from "next/link";
import { useState } from "react";

function InventoryTable({ items }: { items: InventoryItem[] }) {
    const stockLevelText = {
        'In Stock': 'En Stock',
        'Low Stock': 'Stock Faible',
        'Out of Stock': 'En Rupture'
    };
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Nom de l'article</TableHead>
                    <TableHead>Quantité</TableHead>
                    <TableHead>Unité</TableHead>
                    <TableHead className="text-center">Niveau de stock</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {items.map((item) => (
                    <TableRow key={item.id}>
                        <TableCell className="font-medium">{item.name}</TableCell>
                        <TableCell>{item.quantity}</TableCell>
                        <TableCell>{item.unit}</TableCell>
                        <TableCell className="text-center">
                            <Badge variant={item.stockLevel === 'In Stock' ? 'default' : item.stockLevel === 'Low Stock' ? 'secondary' : 'destructive'}
                                className="capitalize">
                                {stockLevelText[item.stockLevel]}
                            </Badge>
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}


export default function InventoryPage() {
    const [ingredients, setIngredients] = useState<InventoryItem[]>(inventoryData.filter(item => item.type === 'Ingredient'));

    const handleAddItem = () => {
        // This is a placeholder action. In a real app, you'd likely open a dialog
        // or add a new empty row that can be edited.
        console.log("Add item button clicked");
        const newItem: InventoryItem = {
            id: `INV${Math.floor(Math.random() * 1000)}`,
            name: 'Nouvel Article',
            type: 'Ingredient',
            quantity: 0,
            unit: 'kg',
            stockLevel: 'Out of Stock'
        };
        // For demonstration, we'll just add a new item to the list.
        // setIngredients([...ingredients, newItem]);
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
                <Button onClick={handleAddItem}>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Ajouter un article
                </Button>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="font-headline">Ingrédients</CardTitle>
                </CardHeader>
                <CardContent>
                    <InventoryTable items={ingredients} />
                </CardContent>
            </Card>
        </div>
    );
}
