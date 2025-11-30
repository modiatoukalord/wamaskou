'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { salesData, pointsOfSaleData, distributionData } from "@/lib/data";
import { ArrowLeft, DollarSign, ShoppingCart, ArchiveX } from "lucide-react";
import Link from "next/link";
import React, { useState, useMemo } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function POSPerformancePage() {

    const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
    const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());

    const years = Array.from(new Set(salesData.map(sale => new Date(sale.date).getFullYear()))).sort((a, b) => b - a);
    const months = [
        { value: 0, label: "Janvier" }, { value: 1, label: "Février" }, { value: 2, label: "Mars" },
        { value: 3, label: "Avril" }, { value: 4, label: "Mai" }, { value: 5, label: "Juin" },
        { value: 6, label: "Juillet" }, { value: 7, label: "Août" }, { value: 8, label: "Septembre" },
        { value: 9, label: "Octobre" }, { value: 10, label: "Novembre" }, { value: 11, label: "Décembre" },
    ];

    const posPerformance = useMemo(() => {
        return pointsOfSaleData.map(pos => {
            const posSales = salesData.filter(sale => {
                const saleDate = new Date(sale.date);
                return sale.pointOfSaleId === pos.id &&
                       sale.status === 'Paid' &&
                       saleDate.getMonth() === selectedMonth &&
                       saleDate.getFullYear() === selectedYear;
            });
            
            const posDistribution = distributionData.filter(dist => {
                const distDate = new Date(dist.date);
                return dist.pointOfSaleId === pos.id &&
                       distDate.getMonth() === selectedMonth &&
                       distDate.getFullYear() === selectedYear;
            });

            const totalRevenue = posSales.reduce((sum, sale) => sum + sale.total, 0);
            const totalSalesCount = posSales.length;

            const totalDistributed = posDistribution.reduce((sum, dist) => sum + dist.items.reduce((itemSum, item) => itemSum + item.quantity, 0), 0);
            const totalSold = posSales.reduce((sum, sale) => sum + sale.items.reduce((itemSum, item) => itemSum + item.quantity, 0), 0);
            const unsoldItems = totalDistributed - totalSold;


            return {
                ...pos,
                totalRevenue,
                totalSales: totalSalesCount,
                unsoldItems: unsoldItems > 0 ? unsoldItems : 0, // Ensure it's not negative
            };
        });
    }, [selectedMonth, selectedYear]);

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
                    <h1 className="text-3xl font-headline font-bold tracking-tight">Performance des Points de Vente</h1>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                    <Select value={String(selectedMonth)} onValueChange={(value) => setSelectedMonth(Number(value))}>
                        <SelectTrigger className="w-full sm:w-[180px]">
                            <SelectValue placeholder="Mois" />
                        </SelectTrigger>
                        <SelectContent>
                            {months.map(month => (
                                <SelectItem key={month.value} value={String(month.value)}>{month.label}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Select value={String(selectedYear)} onValueChange={(value) => setSelectedYear(Number(value))}>
                        <SelectTrigger className="w-full sm:w-[120px]">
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
                                <ArchiveX className="h-6 w-6 text-destructive mr-4" />
                                <div>
                                    <p className="text-sm text-muted-foreground">Articles Invendus</p>
                                    <p className="text-lg font-bold">{pos.unsoldItems} Unités</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
}
