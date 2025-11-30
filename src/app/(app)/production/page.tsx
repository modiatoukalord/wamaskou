'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { productionData } from "@/lib/data";
import { ArrowLeft, PlusCircle, ChevronDown } from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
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
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";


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
        <div className="space-y-4">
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
                <Dialog>
                    <DialogTrigger asChild>
                        <Button>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Ajouter un rapport
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[425px]">
                        <DialogHeader>
                            <DialogTitle className="font-headline">Ajouter un rapport de production</DialogTitle>
                            <DialogDescription>
                                Remplissez les détails ci-dessous. La quantité pour la vente sera calculée automatiquement.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                             <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="date" className="text-right">Date</Label>
                                <Input id="date" type="date" defaultValue={new Date().toISOString().substring(0, 10)} className="col-span-3" />
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="productName" className="text-right">Produit</Label>
                                <Input id="productName" placeholder="ex: Croissant" className="col-span-3" />
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="quantityProduced" className="text-right">Total Produit</Label>
                                <Input id="quantityProduced" type="number" placeholder="0" className="col-span-3" />
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="quantityFailed" className="text-right">Ratés</Label>
                                <Input id="quantityFailed" type="number" placeholder="0" className="col-span-3" />
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="quantityForStaff" className="text-right">Pour le Personnel</Label>
                                <Input id="quantityForStaff" type="number" placeholder="0" className="col-span-3" />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="submit">Enregistrer le rapport</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>

            <div className="space-y-4">
                {Object.entries(groupedByDate).sort(([dateA], [dateB]) => new Date(dateB).getTime() - new Date(dateA).getTime()).map(([date, logs]) => (
                    <Collapsible key={date} asChild>
                         <Card>
                            <CollapsibleTrigger asChild>
                                <div className="flex items-center justify-between cursor-pointer p-6">
                                    <div>
                                        <CardTitle className="font-headline text-lg">{format(new Date(date), 'EEEE, dd MMMM yyyy', { locale: fr })}</CardTitle>
                                        <CardDescription className="mt-1">Rapport de production pour cette journée.</CardDescription>
                                    </div>
                                    <Button variant="ghost" size="icon">
                                        <ChevronDown className="h-5 w-5 transition-transform duration-200" />
                                        <span className="sr-only">Voir les détails</span>
                                    </Button>
                                </div>
                            </CollapsibleTrigger>
                            <CollapsibleContent>
                                <CardContent className="pt-0">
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
                            </CollapsibleContent>
                        </Card>
                    </Collapsible>
                ))}
            </div>
        </div>
    );
}
