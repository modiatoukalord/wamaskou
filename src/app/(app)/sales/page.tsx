'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { salesData } from "@/lib/data";
import { DollarSign, PlusCircle, ArrowLeft } from "lucide-react";
import Link from "next/link";
import React from "react";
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
                 <Dialog>
                    <DialogTrigger asChild>
                        <Button>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Ajouter une vente
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[425px]">
                        <DialogHeader>
                            <DialogTitle className="font-headline">Enregistrer une nouvelle vente</DialogTitle>
                            <DialogDescription>
                                Remplissez les détails de la vente ci-dessous.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="customerName" className="text-right">Client</Label>
                                <Input id="customerName" placeholder="Nom du client" className="col-span-3" />
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="itemName" className="text-right">Article</Label>
                                <Input id="itemName" placeholder="ex: Croissant" className="col-span-3" />
                            </div>
                             <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="quantity" className="text-right">Quantité</Label>
                                <Input id="quantity" type="number" placeholder="1" className="col-span-3" />
                            </div>
                             <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="unitPrice" className="text-right">Prix Unitaire</Label>
                                <Input id="unitPrice" type="number" placeholder="0.00" className="col-span-3" />
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="status" className="text-right">Statut</Label>
                                <Select>
                                    <SelectTrigger className="col-span-3">
                                        <SelectValue placeholder="Sélectionnez un statut" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="Paid">Payé</SelectItem>
                                        <SelectItem value="Pending">En attente</SelectItem>
                                        <SelectItem value="Cancelled">Annulé</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="submit">Enregistrer la vente</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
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
                    <CardTitle className="font-headline">Détail des commandes</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>ID Commande</TableHead>
                                <TableHead>Date</TableHead>
                                <TableHead>Article</TableHead>
                                <TableHead className="text-right">PU</TableHead>
                                <TableHead className="text-right">Quantité</TableHead>
                                <TableHead className="text-right">Total Article</TableHead>
                                <TableHead className="text-center">Statut</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {salesData.map((sale) => (
                                <React.Fragment key={sale.id}>
                                    {sale.items.map((item, itemIndex) => (
                                        <TableRow key={`${sale.id}-${itemIndex}`}>
                                            {itemIndex === 0 && (
                                                <>
                                                    <TableCell rowSpan={sale.items.length} className="font-medium align-top">{sale.id}</TableCell>
                                                    <TableCell rowSpan={sale.items.length} className="align-top">{new Date(sale.date).toLocaleDateString()}</TableCell>
                                                </>
                                            )}
                                            <TableCell>{item.name}</TableCell>
                                            <TableCell className="text-right">{item.unitPrice.toFixed(2)} Fcfa</TableCell>
                                            <TableCell className="text-right">{item.quantity}</TableCell>
                                            <TableCell className="text-right">{(item.quantity * item.unitPrice).toFixed(2)} Fcfa</TableCell>
                                            {itemIndex === 0 && (
                                                <TableCell rowSpan={sale.items.length} className="text-center align-top">
                                                    <Badge variant={sale.status === 'Paid' ? 'default' : sale.status === 'Pending' ? 'secondary' : 'destructive'}
                                                        className="capitalize">
                                                        {sale.status === 'Paid' ? 'Payé' : sale.status === 'Pending' ? 'En attente' : 'Annulé'}
                                                    </Badge>
                                                </TableCell>
                                            )}
                                        </TableRow>
                                    ))}
                                    <TableRow className="border-t-2 border-primary/50">
                                         <TableCell colSpan={5} className="text-right font-bold">Total Commande {sale.id}</TableCell>
                                         <TableCell colSpan={2} className="text-right font-bold">{sale.total.toFixed(2)} Fcfa</TableCell>
                                    </TableRow>
                                 </React.Fragment>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
