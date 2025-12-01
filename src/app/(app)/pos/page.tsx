'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ArrowLeft, DollarSign, ShoppingCart, Archive, PlusCircle, Calendar as CalendarIcon, X } from "lucide-react";
import Link from "next/link";
import React, { useState, useMemo, useEffect } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useFirebase, useCollection, useMemoFirebase } from "@/firebase";
import { collection, query } from "firebase/firestore";
import type { Sale, PointOfSale, DistributionLog, Product } from "@/lib/types";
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

    const productsQuery = useMemoFirebase(() => firestore ? collection(firestore, 'products') : null, [firestore]);
    const { data: productsData, isLoading: isLoadingProducts } = useCollection<Product>(productsQuery);

    const productsMap = useMemo(() => {
        if (!productsData) return new Map<string, Product>();
        return new Map(productsData.map(p => [p.name, p]));
    }, [productsData]);

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [selectedPosId, setSelectedPosId] = useState('');
    const [saleDate, setSaleDate] = useState<Date | undefined>(new Date());
    const [items, setItems] = useState([{ name: '', quantity: 1, unitPrice: '' }]);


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
            
            const totalDistributed = posDistribution.reduce((sum, dist) => sum + dist.items.reduce((itemSum, item) => itemSum + item.quantity, 0), 0);
            const totalSold = posSales.reduce((sum, sale) => sum + sale.items.reduce((itemSum, item) => itemSum + item.quantity, 0), 0);
            const unsoldItems = totalDistributed - totalSold;


            return {
                ...pos,
                totalRevenue,
                equivalentUnitsSold: totalRevenue / 100,
                unsoldItems: unsoldItems > 0 ? unsoldItems : 0, // Ensure it's not negative
            };
        });
    }, [selectedMonth, selectedYear, pointsOfSaleData, salesData, distributionData]);

    const availableStock = useMemo(() => {
        if (!selectedPosId || !saleDate || !distributionData || !salesData || !productsData) return {};
        
        const stock: Record<string, number> = {};
        const saleDay = saleDate.setHours(0, 0, 0, 0);

        productsData.forEach(product => {
            const distributed = distributionData
                .filter(d => d.pointOfSaleId === selectedPosId && new Date(d.date).setHours(0,0,0,0) <= saleDay)
                .flatMap(d => d.items)
                .filter(item => item.productName === product.name)
                .reduce((sum, item) => sum + item.quantity, 0);

            const sold = salesData
                .filter(s => s.pointOfSaleId === selectedPosId && new Date(s.date).setHours(0,0,0,0) <= saleDay)
                .flatMap(s => s.items)
                .filter(item => item.name === product.name)
                .reduce((sum, item) => sum + item.quantity, 0);

            stock[product.name] = distributed - sold;
        });

        return stock;
    }, [selectedPosId, saleDate, distributionData, salesData, productsData]);

    const isSaveDisabled = useMemo(() => {
        return items.some(item => {
            if (!item.name) return false;
            const quantity = parseInt(item.quantity as any) || 0;
            const stock = availableStock[item.name] || 0;
            return quantity > stock;
        });
    }, [items, availableStock]);


    const handleAddItem = () => {
        setItems([...items, { name: '', quantity: 1, unitPrice: '' }]);
    };

    const handleItemChange = (index: number, field: string, value: string | number) => {
        const newItems = [...items];
        const item = { ...newItems[index] };
        // @ts-ignore
        item[field] = value;

        if (field === 'name') {
            const product = productsMap.get(value as string);
            if (product) {
                item.unitPrice = String(product.price);
            }
        }
        
        newItems[index] = item;
        setItems(newItems);
    };

    const handleRemoveItem = (index: number) => {
        setItems(items.filter((_, i) => i !== index));
    };
    
    const handleSaveSale = () => {
        if (!firestore || !selectedPosId || !saleDate) {
            alert("Veuillez sélectionner un point de vente et une date.");
            return;
        }

        const validItems = items.filter(i => i.name && i.quantity > 0 && i.unitPrice);
        if (validItems.length === 0) {
            alert("Veuillez ajouter au moins un article valide.");
            return;
        }
        
        const total = validItems.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (parseFloat(item.unitPrice) || 0), 0);
        const selectedPos = pointsOfSaleData?.find(p => p.id === selectedPosId);

        const newSale: Omit<Sale, 'id'> = {
            date: saleDate.toISOString(),
            pointOfSaleId: selectedPosId,
            pointOfSaleName: selectedPos?.name || 'Inconnu',
            total: total,
            status: 'Paid',
            type: 'pos',
            items: validItems.map(i => ({
                name: i.name,
                quantity: Number(i.quantity),
                unitPrice: parseFloat(i.unitPrice),
            }))
        };

        addDocumentNonBlocking(collection(firestore, 'orders'), newSale);

        setIsDialogOpen(false);
        setSelectedPosId('');
        setSaleDate(new Date());
        setItems([{ name: '', quantity: 1, unitPrice: '' }]);
    };

    const isLoading = isLoadingSales || isLoadingPos || isLoadingDist || isLoadingProducts;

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
                     <Dialog open={isDialogOpen} onOpenChange={(open) => {
                         setIsDialogOpen(open);
                         if (!open) {
                            setSelectedPosId('');
                            setSaleDate(new Date());
                            setItems([{ name: '', quantity: 1, unitPrice: '' }]);
                         }
                     }}>
                        <DialogTrigger asChild>
                            <Button className="w-full sm:w-auto">
                                <PlusCircle className="mr-2 h-4 w-4" />
                                Enregistrer une Vente
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-xl">
                            <DialogHeader>
                                <DialogTitle className="font-headline">Enregistrer une Vente Journalière</DialogTitle>
                                <DialogDescription>
                                    Saisissez le détail des ventes pour un point de vente à une date donnée. Le stock disponible est calculé automatiquement.
                                </DialogDescription>
                            </DialogHeader>
                             <div className="grid gap-4 py-4 max-h-[60vh] overflow-y-auto pr-4">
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
                                            disabled={(date) => date > new Date()}
                                        />
                                        </PopoverContent>
                                    </Popover>
                                </div>

                                <div className="my-4 border-t"></div>
                            
                                <h3 className="font-medium text-lg mb-2">Articles Vendus</h3>
                                {items.map((item, index) => {
                                    const stock = availableStock[item.name] ?? 0;
                                    const quantity = parseInt(item.quantity as any) || 0;
                                    const hasError = quantity > stock;
                                    return (
                                        <div key={index} className="grid grid-cols-12 items-start gap-2 border p-3 rounded-lg relative">
                                            <div className="col-span-5">
                                                <Label htmlFor={`itemName-${index}`} className="text-xs">Article</Label>
                                                <Select
                                                    value={item.name}
                                                    onValueChange={(value) => handleItemChange(index, 'name', value)}
                                                    disabled={!selectedPosId || !saleDate}
                                                >
                                                    <SelectTrigger id={`itemName-${index}`}>
                                                        <SelectValue placeholder="Sélectionnez..." />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {isLoadingProducts ? <SelectItem value="loading" disabled>Chargement...</SelectItem> : productsData?.map(product => (
                                                            <SelectItem key={product.id} value={product.name}>
                                                                {product.name} (Dispo: {availableStock[product.name] ?? 'N/A'})
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="col-span-3">
                                                <Label htmlFor={`quantity-${index}`} className="text-xs">Quantité</Label>
                                                <Input 
                                                    id={`quantity-${index}`} 
                                                    type="number" 
                                                    placeholder="1" 
                                                    value={item.quantity}
                                                    onChange={(e) => handleItemChange(index, 'quantity', parseInt(e.target.value) || 1)}
                                                    className={cn(hasError && "border-destructive focus-visible:ring-destructive")}
                                                />
                                            </div>
                                            <div className="col-span-3">
                                                <Label htmlFor={`unitPrice-${index}`} className="text-xs">Prix Unitaire</Label>
                                                <Input 
                                                    id={`unitPrice-${index}`} 
                                                    type="number" 
                                                    placeholder="0.00"
                                                    value={item.unitPrice}
                                                    onChange={(e) => handleItemChange(index, 'unitPrice', e.target.value)}
                                                />
                                            </div>
                                            <div className="col-span-1 flex items-center h-full">
                                                {items.length > 1 && (
                                                    <Button variant="ghost" size="icon" onClick={() => handleRemoveItem(index)} className="text-destructive h-8 w-8 self-end">
                                                        <X className="h-4 w-4" />
                                                    </Button>
                                                )}
                                            </div>
                                            {hasError && (
                                                <p className="col-span-12 text-xs text-destructive mt-1">
                                                    La quantité dépasse le stock disponible ({stock}).
                                                </p>
                                            )}
                                        </div>
                                    )
                                })}
                                <Button variant="outline" onClick={handleAddItem} disabled={!selectedPosId || !saleDate}>
                                    <PlusCircle className="mr-2 h-4 w-4" />
                                    Ajouter un article
                                </Button>
                            </div>
                            <DialogFooter>
                                <Button onClick={handleSaveSale} disabled={isSaveDisabled}>Enregistrer la Vente</Button>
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
                                        <p className="text-sm text-muted-foreground">Quantités vendues (équiv. 100 Fcfa)</p>
                                        <p className="text-xl font-bold">{Math.floor(pos.equivalentUnitsSold)}</p>
                                    </div>
                                </div>
                                 <div className="flex items-center p-4 bg-muted/50 rounded-lg">
                                    <Archive className="h-6 w-6 text-muted-foreground mr-4" />
                                    <div>
                                        <p className="text-sm text-muted-foreground">Produits en stock</p>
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
