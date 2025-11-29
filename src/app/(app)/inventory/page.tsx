
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { inventoryData } from "@/lib/data";
import { PlusCircle } from "lucide-react";
import type { InventoryItem } from "@/lib/types";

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
    const ingredients = inventoryData.filter(item => item.type === 'Ingredient');
    const finishedGoods = inventoryData.filter(item => item.type === 'Finished Good');

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-3xl font-headline font-bold tracking-tight">Inventaire</h1>
                <Button>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Ajouter un article
                </Button>
            </div>

            <Card>
                <CardContent className="p-0">
                    <Tabs defaultValue="ingredients">
                        <div className="border-b">
                            <TabsList className="bg-transparent p-0 h-auto m-4">
                                <TabsTrigger value="ingredients" className="py-2 px-4 data-[state=active]:bg-secondary data-[state=active]:shadow-none rounded-md">Ingrédients</TabsTrigger>
                                <TabsTrigger value="finished_goods" className="py-2 px-4 data-[state=active]:bg-secondary data-[state=active]:shadow-none rounded-md">Produits Finis</TabsTrigger>
                            </TabsList>
                        </div>
                        <TabsContent value="ingredients" className="p-4">
                            <InventoryTable items={ingredients} />
                        </TabsContent>
                        <TabsContent value="finished_goods" className="p-4">
                            <InventoryTable items={finishedGoods} />
                        </TabsContent>
                    </Tabs>
                </CardContent>
            </Card>
        </div>
    );
}
