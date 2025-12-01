'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ArrowLeft, DollarSign, ShoppingCart, ArchiveX, PlusCircle, Calendar as CalendarIcon } from "lucide-react";
import Link from "next/link";
import React, { useState, useMemo, useEffect } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useFirebase, useCollection, useMemoFirebase } from "@/firebase";
import { collection, addDoc } from "firebase/firestore";
import type { Sale, PointOfSale, DistributionLog } from "@/lib/types";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { addDocumentNonBlocking } from "@/firebase/non-blocking-updates";

export default function POSPerformancePage() {
    const { firestore } = useFirebase();

    const salesQuery = useMemoFirebase(() => firestore ? collection(firestore, 'orders') : null, [firestore]);
    const { data: salesData, isLoading: isLoadingSales } = useCollection<Sale>(salesQuery);
    
    const posQuery = useMemoFirebase(() => firestore ? collection(firestore, 'pointsOfSale') : null, [firestore]);
    const { data: pointsOfSaleData, isLoading: isLoadingPos } = useCollection<PointOfSale>(posQuery);

    const distributionQuery = useMemoFirebase(() => firestore ? collection(firestore, 'distributionLogs') : null, [firestore]);
    const { data: distributionData, isLoading: isLoadingDist } = useCollection<DistributionLog>(distributionQuery);

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [selectedPosId, setSelectedPosId] = useState('');
    const [saleDate, setSaleDate] = useState<Date | undefined>(new Date());
    const [totalAmount, setTotalAmount] = useState('');


    const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
    const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());

    const years = useMemo(() => {
        if (!salesData) return [new Date().getFullYear()];
        return Array.from(new Set(salesData.map(sale => new Date(sale.date).getFullYear()))).sort((a, b) => b - a);
    }, [salesData]);

    const months = [
        { value: 0, label: "Janvier" }, { value: 1, label: "Février" }, { value: 2, label: "Mars" },
        { value: 3, label: "Avril" }, { value: 4, label: "Mai" }, { value: 5, label: "Juin" },
        { value: 6, label: "Juillet" }, { value: 7, label: "Août" }, { value: 8, label: "Septembre" },
        { value: 9, label: "Octobre" }, { value: 10, label: "Novembre" }, { value: 11, label: "Décembre" },
    ];

    const posPerformance = useMemo(() => {
        if (!pointsOfSaleData || !salesData || !distributionData) return [];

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
    }, [selectedMonth, selectedYear, pointsOfSaleData, salesData, distributionData]);

    const handleSaveSale = () => {
        if (!firestore || !selectedPosId || !saleDate || !totalAmount) {
            alert("Veuillez remplir tous les champs.");
            return;
        }

        const amount = parseFloat(totalAmount);
        if (isNaN(amount) || amount <= 0) {
            alert("Veuillez saisir un montant valide.");
            return;
        }
        
        const selectedPos = pointsOfSaleData?.find(p => p.id === selectedPosId);

        const newSale: Omit<Sale, 'id'> = {
            date: saleDate.toISOString(),
            pointOfSaleId: selectedPosId,
            pointOfSaleName: selectedPos?.name || 'Inconnu',
            total: amount,
            status: 'Paid',
            type: 'pos',
            items: [{
                name: 'Vente journalière',
                quantity: 1,
                unitPrice: amount,
            }]
        };

        addDocumentNonBlocking(collection(firestore, 'orders'), newSale);

        setIsDialogOpen(false);
        setSelectedPosId('');
        setSaleDate(new Date());
        setTotalAmount('');
    };

    const isLoading = isLoadingSales || isLoadingPos || isLoadingDist;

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
                     <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                        <DialogTrigger asChild>
                            <Button className="w-full sm:w-auto">
                                <PlusCircle className="mr-2 h-4 w-4" />
                                Enregistrer une Vente
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle className="font-headline">Enregistrer une Vente Journalière</DialogTitle>
                                <DialogDescription>
                                    Saisissez le total des ventes pour un point de vente à une date donnée.
                                </DialogDescription>
                            </DialogHeader>
                             <div className="grid gap-4 py-4">
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="pos" className="text-right">Point de Vente</Label>
                                    <Select value={selectedPosId} onValueChange={setSelectedPosId}>
                                        <SelectTrigger className="col-span-3">
                                            <SelectValue placeholder="Sélectionnez..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {isLoadingPos ? <SelectItem value="loading" disabled>Chargement...</SelectItem> :
                                             pointsOfSaleData?.map(pos => <SelectItem key={pos.id} value={pos.id}>{pos.name}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label className="text-right">Date</Label>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                        <Button
                                            variant={"outline"}
                                            className={cn(
                                            "col-span-3 justify-start text-left font-normal",
                                            !saleDate && "text-muted-foreground"
                                            )}
                                        >
                                            <CalendarIcon className="mr-2 h-4 w-4" />
                                            {saleDate ? format(saleDate, "PPP", { locale: fr }) : <span>Choisir une date</span>}
                                        </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0">
                                        <Calendar
                                            mode="single"
                                            selected={saleDate}
                                            onSelect={setSaleDate}
                                            initialFocus
                                            locale={fr}
                                        />
                                        </PopoverContent>
                                    </Popover>
                                </div>
                                 <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="totalAmount" className="text-right">Montant Total</Label>
                                    <Input 
                                        id="totalAmount" 
                                        type="number"
                                        value={totalAmount}
                                        onChange={(e) => setTotalAmount(e.target.value)}
                                        className="col-span-3" 
                                        placeholder="0.00"
                                    />
                                </div>
                            </div>
                            <DialogFooter>
                                <Button onClick={handleSaveSale}>Enregistrer la Vente</Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>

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

            {isLoading ? (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {[...Array(3)].map((_, i) => (
                        <Card key={i}>
                            <CardHeader>
                                <div className="h-5 w-2/3 bg-muted rounded-md animate-pulse"></div>
                                <div className="h-4 w-1/3 bg-muted rounded-md animate-pulse mt-1"></div>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="h-16 bg-muted/50 rounded-lg animate-pulse"></div>
                                <div className="h-16 bg-muted/50 rounded-lg animate-pulse"></div>
                                <div className="h-16 bg-muted/50 rounded-lg animate-pulse"></div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            ) : posPerformance.length > 0 ? (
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
            ) : (
                <Card>
                    <CardContent className="pt-6 text-center text-muted-foreground">
                        Aucune donnée de performance à afficher pour la période sélectionnée.
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
