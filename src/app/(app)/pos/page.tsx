'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { salesData, pointsOfSaleData } from "@/lib/data";
import { ArrowLeft, DollarSign, ShoppingCart, Star } from "lucide-react";
import Link from "next/link";
import React from "react";

export default function POSPerformancePage() {
    const posPerformance = pointsOfSaleData.map(pos => {
        const posSales = salesData.filter(sale => sale.pointOfSaleId === pos.id && sale.status === 'Paid');
        
        const totalRevenue = posSales.reduce((sum, sale) => sum + sale.total, 0);
        const totalSales = posSales.length;

        const productQuantities = posSales.flatMap(sale => sale.items).reduce((acc, item) => {
            acc[item.name] = (acc[item.name] || 0) + item.quantity;
            return acc;
        }, {} as Record<string, number>);

        const topProduct = Object.entries(productQuantities).sort(([, a], [, b]) => b - a)[0];

        return {
            ...pos,
            totalRevenue,
            totalSales,
            topProduct: topProduct ? `${topProduct[0]} (${topProduct[1]})` : 'N/A',
        };
    });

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
                    <h1 className="text-3xl font-headline font-bold tracking-tight">Performance des Points de Vente</h1>
                </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {posPerformance.map(pos => (
                    <Card key={pos.id} className="flex flex-col">
                        <CardHeader>
                            <CardTitle className="font-headline text-xl">{pos.name}</CardTitle>
                            <CardDescription>{pos.location}</CardDescription>
                        </CardHeader>
                        <CardContent className="flex-grow grid gap-4">
                            <div className="flex items-center p-4 bg-muted/50 rounded-lg">
                                <DollarSign className="h-6 w-6 text-primary mr-4" />
                                <div>
                                    <p className="text-sm text-muted-foreground">Chiffre d'Affaires</p>
                                    <p className="text-xl font-bold">{pos.totalRevenue.toLocaleString('fr-FR')} Fcfa</p>
                                </div>
                            </div>
                             <div className="flex items-center p-4 bg-muted/50 rounded-lg">
                                <ShoppingCart className="h-6 w-6 text-primary mr-4" />
                                <div>
                                    <p className="text-sm text-muted-foreground">Nombre de Ventes</p>
                                    <p className="text-xl font-bold">{pos.totalSales}</p>
                                </div>
                            </div>
                             <div className="flex items-center p-4 bg-muted/50 rounded-lg">
                                <Star className="h-6 w-6 text-amber-500 mr-4" />
                                <div>
                                    <p className="text-sm text-muted-foreground">Top Produit</p>
                                    <p className="text-lg font-bold">{pos.topProduct}</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
}
