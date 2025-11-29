'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { salesData } from "@/lib/data";
import { DollarSign, PlusCircle, ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function SalesPage() {
    const todayRevenue = salesData
        .filter(sale => new Date(sale.date).toDateString() === new Date().toDateString() && sale.status === 'Paid')
        .reduce((sum, sale) => sum + sale.total, 0);

    const monthRevenue = salesData
        .filter(sale => new Date(sale.date).getMonth() === new Date().getMonth() && sale.status === 'Paid')
        .reduce((sum, sale) => sum + sale.total, 0);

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
                    <h1 className="text-3xl font-headline font-bold tracking-tight">Ventes & Commandes</h1>
                </div>
                <Button>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Ajouter une vente
                </Button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Revenu d'aujourd'hui</CardTitle>
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{todayRevenue.toFixed(2)} Fcfa</div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Revenu de ce mois</CardTitle>
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{monthRevenue.toFixed(2)} Fcfa</div>
                    </CardContent>
                </Card>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="font-headline">Toutes les commandes</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>ID Commande</TableHead>
                                <TableHead>Client</TableHead>
                                <TableHead>Date</TableHead>
                                <TableHead className="text-right">Total</TableHead>
                                <TableHead className="text-center">Statut</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {salesData.map((sale) => (
                                <TableRow key={sale.id}>
                                    <TableCell className="font-medium">{sale.id}</TableCell>
                                    <TableCell>{sale.customerName}</TableCell>
                                    <TableCell>{new Date(sale.date).toLocaleDateString()}</TableCell>
                                    <TableCell className="text-right">{sale.total.toFixed(2)} Fcfa</TableCell>
                                    <TableCell className="text-center">
                                    <Badge variant={sale.status === 'Paid' ? 'default' : sale.status === 'Pending' ? 'secondary' : 'destructive'} 
                                        className="capitalize">
                                        {sale.status === 'Paid' ? 'Payé' : sale.status === 'Pending' ? 'En attente' : 'Annulé'}
                                        </Badge>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
