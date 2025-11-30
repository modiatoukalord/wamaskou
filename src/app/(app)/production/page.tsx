'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { productionData } from "@/lib/data";
import { ArrowLeft, PlusCircle } from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";

export default function ProductionPage() {

    // Group by date
    const groupedByDate = productionData.reduce((acc, log) => {
        const date = log.date;
        if (!acc[date]) {
            acc[date] = [];
        }
        acc[date].push(log);
        return acc;
    }, {} as Record<string, typeof productionData>);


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
                    <h1 className="text-3xl font-headline font-bold tracking-tight">Suivi de Production</h1>
                </div>
                <Button>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Ajouter un rapport
                </Button>
            </div>

            {Object.entries(groupedByDate).sort(([dateA], [dateB]) => new Date(dateB).getTime() - new Date(dateA).getTime()).map(([date, logs]) => (
                <Card key={date}>
                    <CardHeader>
                        <CardTitle className="font-headline">{format(new Date(date), 'EEEE, dd MMMM yyyy')}</CardTitle>
                        <CardDescription>Rapport de production pour cette journée.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Produit</TableHead>
                                    <TableHead className="text-right">Total Produit</TableHead>
                                    <TableHead className="text-right text-destructive">Ratés</TableHead>
                                    <TableHead className="text-right text-amber-600">Pour le Personnel</TableHead>
                                    <TableHead className="text-right font-bold text-primary">Pour la Vente</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {logs.map((log) => (
                                    <TableRow key={log.id}>
                                        <TableCell className="font-medium">{log.productName}</TableCell>
                                        <TableCell className="text-right">{log.quantityProduced}</TableCell>
                                        <TableCell className="text-right text-destructive">{log.quantityFailed}</TableCell>
                                        <TableCell className="text-right text-amber-600">{log.quantityForStaff}</TableCell>
                                        <TableCell className="text-right font-bold text-primary">{log.quantityForSale}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            ))}
        </div>
    );
}
