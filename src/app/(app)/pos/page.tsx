
'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ArrowLeft, DollarSign, ShoppingCart, Archive, PlusCircle, Calendar as CalendarIcon, X, ChevronDown, History, User, MoreHorizontal, Edit, Trash2, Ban, Check, ChevronsUpDown } from "lucide-react";
import Link from "next/link";
import React, { useState, useMemo, useEffect } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useFirebase, useCollection, useMemoFirebase } from "@/firebase";
import { collection, query, where, doc } from "firebase/firestore";
import type { Sale, PointOfSale, DistributionLog, Product, ProductionLog } from "@/lib/types";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { format, subDays } from 'date-fns';
import { fr } from 'date-fns/locale';
import { addDocumentNonBlocking, updateDocumentNonBlocking, deleteDocumentNonBlocking } from "@/firebase/non-blocking-updates";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { useUserPermissions } from "@/lib/permissions";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from "@/components/ui/command";


type SaleItem = {
    name: string;
    quantity: number;
    unitPrice: string;
    isDayOld: boolean;
};

export default function POSPerformancePage() {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const { userRole } = useUserPermissions();
    const isReadOnly = useMemo(() => ['RAF', 'Pointeur'].includes(userRole || ''), [userRole]);
    const canAccessSales = useMemo(() => ['Manager', 'Responsable PEC', 'RAF'].includes(userRole || ''), [userRole]);

    const salesQuery = useMemoFirebase(() => {
        if (!firestore || !canAccessSales) return null;
        return query(collection(firestore, 'orders'), where('status', '==', 'Paid'));
    }, [firestore, canAccessSales]);
    const { data: salesData, isLoading: isLoadingSales } = useCollection<Sale>(salesQuery);
    
    const posQuery = useMemoFirebase(() => firestore ? collection(firestore, 'pointsOfSale') : null, [firestore]);
    const { data: pointsOfSaleData, isLoading: isLoadingPos } = useCollection<PointOfSale>(posQuery);

    const distributionQuery = useMemoFirebase(() => firestore ? collection(firestore, 'distributionLogs') : null, [firestore]);
    const { data: distributionData, isLoading: isLoadingDist } = useCollection<DistributionLog>(distributionQuery);

    const productsQuery = useMemoFirebase(() => firestore ? collection(firestore, 'products') : null, [firestore]);
    const { data: productsData, isLoading: isLoadingProducts } = useCollection<Product>(productsQuery);

    const productionLogsQuery = useMemoFirebase(() => firestore ? collection(firestore, 'productionLogs') : null, [firestore]);
    const { data: productionData, isLoading: isLoadingProduction } = useCollection<ProductionLog>(productionLogsQuery);

    const productsMap = useMemo(() => {
        if (!productsData) return new Map<string, Product>();
        return new Map(productsData.map(p => [p.name, p]));
    }, [productsData]);

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingSale, setEditingSale] = useState<Sale | null>(null);

    const [saleType, setSaleType] = useState<Sale['type']>('pos');
    const [customerName, setCustomerName] = useState('');
    const [dialogSelectedPosId, setDialogSelectedPosId] = useState('');
    const [saleDate, setSaleDate] = useState<Date | undefined>(new Date());
    const [items, setItems] = useState<SaleItem[]>([{ name: '', quantity: 1, unitPrice: '', isDayOld: false }]);
    const [openComboboxIndex, setOpenComboboxIndex] = useState<number | null>(null);


    const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
    const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
    const [activePosFilter, setActivePosFilter] = useState<string | null>(null);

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
        if (!pointsOfSaleData || (canAccessSales && !salesData) || !distributionData) return [];

        return pointsOfSaleData.map(pos => {
            const posSales = (salesData || []).filter(sale => {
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
                id: pos.id,
                name: pos.name,
                location: pos.location,
                totalRevenue,
                equivalentUnitsSold: totalRevenue / 100,
                unsoldItems: unsoldItems > 0 ? unsoldItems : 0,
            };
        });
    }, [selectedMonth, selectedYear, pointsOfSaleData, salesData, distributionData, canAccessSales]);
    
    const wholesalePerformance = useMemo(() => {
        if (!canAccessSales || !salesData) return null;

        const wholesaleSales = salesData.filter(sale => {
            const saleDate = new Date(sale.date);
            return sale.type === 'wholesale' &&
                    sale.status === 'Paid' &&
                    saleDate.getMonth() === selectedMonth &&
                    saleDate.getFullYear() === selectedYear;
        });

        if (wholesaleSales.length === 0) return null;

        const totalRevenue = wholesaleSales.reduce((sum, sale) => sum + sale.total, 0);

        return {
            id: 'wholesale',
            name: 'Commandes (Clients Particuliers)',
            location: 'Ventes directes et commandes',
            totalRevenue,
            equivalentUnitsSold: totalRevenue / 100,
        };
    }, [selectedMonth, selectedYear, salesData, canAccessSales]);
    
    const filteredSales = useMemo(() => {
        if (!canAccessSales || !salesData) return [];
        return salesData
            .filter(sale => {
                const saleDate = new Date(sale.date);
                const matchesPeriod = saleDate.getMonth() === selectedMonth && saleDate.getFullYear() === selectedYear;
                if (!matchesPeriod) return false;

                if (activePosFilter) {
                    if (activePosFilter === 'wholesale') {
                        return sale.type === 'wholesale';
                    }
                    return sale.pointOfSaleId === activePosFilter;
                }
                return true;
            })
            .sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [selectedMonth, selectedYear, activePosFilter, salesData, canAccessSales]);


    const availableStockForPos = useMemo(() => {
        if (saleType !== 'pos' || !dialogSelectedPosId || !distributionData || (canAccessSales && !salesData) || !productsData) return {};
        
        const stock: Record<string, number> = {};

        productsData.forEach(product => {
            const totalDistributed = distributionData
                .filter(d => d.pointOfSaleId === dialogSelectedPosId)
                .flatMap(d => d.items)
                .filter(item => item.productName === product.name)
                .reduce((sum, item) => sum + item.quantity, 0);

            const totalSold = (salesData || [])
                .filter(s => s.pointOfSaleId === dialogSelectedPosId && s.type === 'pos' && (!editingSale || s.id !== editingSale.id))
                .flatMap(s => s.items)
                .filter(item => item.name === product.name)
                .reduce((sum, item) => sum + item.quantity, 0);

            stock[product.name] = totalDistributed - totalSold;
        });
        
        return stock;
    }, [saleType, dialogSelectedPosId, distributionData, salesData, productsData, editingSale, canAccessSales]);
    
    const availableStockForWholesale = useMemo(() => {
        if (saleType !== 'wholesale' || !productionData || !distributionData || (canAccessSales && !salesData) || !productsData) return {};
    
        const stock: Record<string, number> = {};
    
        productsData.forEach(product => {
            const totalProductionForSale = productionData
                .filter(p => p.productName === product.name)
                .reduce((sum, p) => sum + p.quantityForSale, 0);
    
            const totalDistributed = distributionData
                .flatMap(d => d.items)
                .filter(item => item.productName === product.name)
                .reduce((sum, item) => sum + item.quantity, 0);
    
            const totalWholesaleSold = (salesData || [])
                .filter(s => s.type === 'wholesale' && (!editingSale || s.id !== editingSale.id))
                .flatMap(s => s.items)
                .filter(item => item.name === product.name)
                .reduce((sum, item) => sum + item.quantity, 0);
            
            stock[product.name] = totalProductionForSale - totalDistributed - totalWholesaleSold;
        });
    
        return stock;
    }, [saleType, productionData, distributionData, salesData, productsData, editingSale, canAccessSales]);

    const availableStock = saleType === 'pos' ? availableStockForPos : availableStockForWholesale;

    const isSaveDisabled = useMemo(() => {
        if (saleType === 'pos' && !dialogSelectedPosId) return true;
        if (saleType === 'wholesale' && !customerName) return true;
        
        return items.some(item => {
            if (!item.name || !item.quantity || !item.unitPrice) return true;
            const quantity = parseInt(item.quantity as any) || 0;
            const stock = availableStock[item.name] || 0;
            return quantity > stock;
        });
    }, [items, availableStock, saleType, dialogSelectedPosId, customerName]);


    const handleAddItem = () => {
        setItems([...items, { name: '', quantity: 1, unitPrice: '', isDayOld: false }]);
    };

    const handleItemChange = (index: number, field: keyof SaleItem, value: string | number | boolean) => {
        const newItems = [...items];
        const item = { ...newItems[index] };
        
        if (field === 'name') {
            const productName = value as string;
            item.name = productName;
            const product = productsMap.get(productName);
            if (product) {
                item.unitPrice = String(product.price);
            }
            item.isDayOld = false;
        } else {
            // @ts-ignore
            item[field] = value;
        }
        
        newItems[index] = item;
        setItems(newItems);
    };

    const toggleDayOldStatus = (index: number) => {
        const newItems = [...items];
        const item = newItems[index];
        const product = productsMap.get(item.name);
        
        if (!product) return;

        const newIsDayOld = !item.isDayOld;
        const newPrice = newIsDayOld ? product.price - 25 : product.price;

        newItems[index] = {
            ...item,
            isDayOld: newIsDayOld,
            unitPrice: String(newPrice),
        };
        
        setItems(newItems);
    };

    const handleRemoveItem = (index: number) => {
        setItems(items.filter((_, i) => i !== index));
    };
    
    const handleSaveSale = () => {
        if (!firestore || !saleDate) return;

        const validItems = items.filter(i => i.name && i.quantity > 0 && i.unitPrice);
        if (validItems.length === 0) {
            toast({ variant: 'destructive', title: "Erreur", description: "Veuillez ajouter au moins un article valide." });
            return;
        }
        
        const total = validItems.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (parseFloat(item.unitPrice) || 0), 0);
        
        const baseSaleData = {
            date: saleDate.toISOString(),
            total: total,
            status: editingSale ? editingSale.status : 'Paid' as Sale['status'],
            items: validItems.map(i => ({
                name: i.name,
                quantity: Number(i.quantity),
                unitPrice: parseFloat(i.unitPrice),
            }))
        };

        let finalSaleData;

        if (saleType === 'pos') {
            const selectedPos = pointsOfSaleData?.find(p => p.id === dialogSelectedPosId);
            finalSaleData = {
                ...baseSaleData,
                type: 'pos' as const,
                pointOfSaleId: dialogSelectedPosId,
                pointOfSaleName: selectedPos?.name || 'Inconnu',
            };
        } else { // wholesale
            finalSaleData = {
                ...baseSaleData,
                type: 'wholesale' as const,
                customerName: customerName,
            };
        }
        
        if (editingSale) {
            updateDocumentNonBlocking(doc(firestore, 'orders', editingSale.id), finalSaleData);
            toast({ title: "Succès", description: "La vente a été mise à jour." });
        } else {
            addDocumentNonBlocking(collection(firestore, 'orders'), finalSaleData);
            toast({ title: "Succès", description: "La vente a été enregistrée." });
        }

        setIsDialogOpen(false);
    };

    const openDialog = (saleToEdit: Sale | null = null) => {
        setEditingSale(saleToEdit);
        if (saleToEdit) {
            setSaleType(saleToEdit.type);
            setSaleDate(new Date(saleToEdit.date));
            setItems(saleToEdit.items.map(item => ({
                name: item.name,
                quantity: item.quantity,
                unitPrice: String(item.unitPrice),
                isDayOld: false // This logic could be improved if day-old status is stored
            })));
            if (saleToEdit.type === 'pos') {
                setDialogSelectedPosId(saleToEdit.pointOfSaleId || '');
                setCustomerName('');
            } else {
                setCustomerName(saleToEdit.customerName || '');
                setDialogSelectedPosId('');
            }
        } else {
            resetDialog();
        }
        setIsDialogOpen(true);
    };

    const handleCancelSale = (saleId: string) => {
        if (!firestore) return;
        updateDocumentNonBlocking(doc(firestore, 'orders', saleId), { status: 'Cancelled' });
        toast({ title: "Vente annulée", description: "Le statut de la vente a été mis à jour." });
    };

    const handleDeleteSale = (saleId: string) => {
        if (!firestore) return;
        deleteDocumentNonBlocking(doc(firestore, 'orders', saleId));
        toast({ title: "Vente supprimée", description: "La vente a été définitivement supprimée." });
    };

    const isLoading = (canAccessSales && isLoadingSales) || isLoadingPos || isLoadingDist || isLoadingProducts || isLoadingProduction;

    const resetDialog = () => {
        setEditingSale(null);
        setDialogSelectedPosId('');
        setCustomerName('');
        setSaleDate(new Date());
        setItems([{ name: '', quantity: 1, unitPrice: '', isDayOld: false }]);
        setSaleType('pos');
    }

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
                    {!isReadOnly && (
                        <Dialog open={isDialogOpen} onOpenChange={(open) => {
                            setIsDialogOpen(open);
                            if (!open) resetDialog();
                        }}>
                            <DialogTrigger asChild>
                                <Button className="w-full sm:w-auto" onClick={() => openDialog()}>
                                    <PlusCircle className="mr-2 h-4 w-4" />
                                    Enregistrer une Vente
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="sm:max-w-xl">
                                <DialogHeader>
                                    <DialogTitle className="font-headline">{editingSale ? 'Modifier' : 'Enregistrer'} une Vente</DialogTitle>
                                    <DialogDescription>
                                        Saisissez les détails pour une vente en point de vente ou pour une commande client.
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="grid gap-4 py-4 max-h-[60vh] overflow-y-auto pr-4">
                                    <div className="grid grid-cols-4 items-center gap-4">
                                        <Label htmlFor="saleType" className="text-right">Type de Vente</Label>
                                        <Select value={saleType} onValueChange={(v) => setSaleType(v as Sale['type'])}>
                                            <SelectTrigger id="saleType" className="col-span-3">
                                                <SelectValue placeholder="Sélectionnez..." />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="pos">Vente en Point de Vente</SelectItem>
                                                <SelectItem value="wholesale">Commande (client particulier)</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    {saleType === 'pos' ? (
                                        <div className="grid grid-cols-4 items-center gap-4">
                                            <Label htmlFor="pos" className="text-right">Point de Vente</Label>
                                            <Select value={dialogSelectedPosId} onValueChange={setDialogSelectedPosId}>
                                                <SelectTrigger id="pos" className="col-span-3">
                                                    <SelectValue placeholder="Sélectionnez..." />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {isLoadingPos ? <SelectItem value="loading" disabled>Chargement...</SelectItem> :
                                                    pointsOfSaleData?.map(pos => <SelectItem key={pos.id} value={pos.id}>{pos.name}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-4 items-center gap-4">
                                            <Label htmlFor="customerName" className="text-right">Nom du Client</Label>
                                            <Input id="customerName" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="col-span-3" placeholder="ex: Cédrick Makwala"/>
                                        </div>
                                    )}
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

                                    <div className="my-4 border-t"></div>
                                
                                    <h3 className="font-medium text-lg mb-2">Articles Vendus</h3>
                                    {items.map((item, index) => {
                                        const stock = availableStock[item.name] ?? 0;
                                        const quantity = parseInt(item.quantity as any) || 0;
                                        const hasError = quantity > stock;
                                        const isDisabled = saleType === 'pos' ? !dialogSelectedPosId : !customerName;
                                        return (
                                            <div key={index} className="grid grid-cols-12 items-start gap-2 border p-3 rounded-lg relative">
                                                <div className="col-span-5">
                                                    <Label htmlFor={`itemName-${index}`} className="text-xs">Article</Label>
                                                    <Popover open={openComboboxIndex === index} onOpenChange={(open) => setOpenComboboxIndex(open ? index : null)}>
                                                        <PopoverTrigger asChild>
                                                            <Button
                                                                variant="outline"
                                                                role="combobox"
                                                                aria-expanded={openComboboxIndex === index}
                                                                className="w-full justify-between"
                                                                disabled={isDisabled || !saleDate}
                                                            >
                                                                {item.name ? item.name : "Sélectionnez..."}
                                                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                                            </Button>
                                                        </PopoverTrigger>
                                                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                                                            <Command>
                                                                <CommandInput placeholder="Rechercher un article..." />
                                                                <CommandEmpty>Aucun article trouvé.</CommandEmpty>
                                                                <CommandGroup>
                                                                    {isLoadingProducts ? <CommandItem disabled>Chargement...</CommandItem> : Object.keys(availableStock).sort().map(productName => (
                                                                        <CommandItem
                                                                            key={productName}
                                                                            value={productName}
                                                                            onSelect={(currentValue) => {
                                                                                handleItemChange(index, 'name', currentValue === item.name ? "" : currentValue);
                                                                                setOpenComboboxIndex(null);
                                                                            }}
                                                                        >
                                                                            <Check
                                                                                className={cn(
                                                                                    "mr-2 h-4 w-4",
                                                                                    item.name === productName ? "opacity-100" : "opacity-0"
                                                                                )}
                                                                            />
                                                                            {productName} (Dispo: {availableStock[productName] ?? 'N/A'})
                                                                        </CommandItem>
                                                                    ))}
                                                                </CommandGroup>
                                                            </Command>
                                                        </PopoverContent>
                                                    </Popover>
                                                </div>
                                                <div className="col-span-2">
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
                                                <div className="col-span-4">
                                                    <Label htmlFor={`unitPrice-${index}`} className="text-xs">Prix Unitaire</Label>
                                                    <div className="flex items-center gap-1">
                                                        <Input 
                                                            id={`unitPrice-${index}`} 
                                                            type="number" 
                                                            placeholder="0.00"
                                                            value={item.unitPrice}
                                                            onChange={(e) => handleItemChange(index, 'unitPrice', e.target.value)}
                                                        />
                                                        <Button 
                                                            variant={item.isDayOld ? 'secondary' : 'outline'}
                                                            size="sm" 
                                                            onClick={() => toggleDayOldStatus(index)} 
                                                            disabled={!item.name}
                                                        >
                                                            Veille
                                                        </Button>
                                                    </div>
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
                                    <Button variant="outline" onClick={handleAddItem} disabled={saleType === 'pos' ? !dialogSelectedPosId : !customerName}>
                                        <PlusCircle className="mr-2 h-4 w-4" />
                                        Ajouter un article
                                    </Button>
                                </div>
                                <DialogFooter>
                                    <Button onClick={handleSaveSale} disabled={isSaveDisabled}>{editingSale ? 'Mettre à jour' : 'Enregistrer'}</Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    )}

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

            <Collapsible>
                <CollapsibleTrigger asChild>
                    <div className="flex w-full items-center justify-center">
                        <Button variant="outline" className="w-full md:w-auto">
                            Afficher la performance par point de vente
                            <ChevronDown className="ml-2 h-4 w-4" />
                        </Button>
                    </div>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-6">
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
                    ) : posPerformance.length > 0 || wholesalePerformance ? (
                        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                            {wholesalePerformance && (
                                <Card 
                                    key={wholesalePerformance.id} 
                                    className={cn(
                                        "flex flex-col cursor-pointer transition-all duration-200 hover:shadow-lg",
                                        activePosFilter === wholesalePerformance.id ? "ring-2 ring-primary shadow-lg" : "hover:ring-1 hover:ring-primary/50"
                                    )}
                                    onClick={() => setActivePosFilter(wholesalePerformance.id === activePosFilter ? null : wholesalePerformance.id)}
                                >
                                    <CardHeader>
                                        <CardTitle className="font-headline text-xl">{wholesalePerformance.name}</CardTitle>
                                        <CardDescription>{wholesalePerformance.location}</CardDescription>
                                    </CardHeader>
                                    <CardContent className="flex-grow grid gap-4">
                                        <div className="flex items-center p-4 bg-muted/50 rounded-lg">
                                            <DollarSign className="h-6 w-6 text-primary mr-4" />
                                            <div>
                                                <p className="text-sm text-muted-foreground">Chiffre d'Affaires</p>
                                                <p className="text-xl font-bold">{wholesalePerformance.totalRevenue.toLocaleString('fr-FR')} Fcfa</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center p-4 bg-muted/50 rounded-lg">
                                            <ShoppingCart className="h-6 w-6 text-primary mr-4" />
                                            <div>
                                                <p className="text-sm text-muted-foreground">Quantités vendues (équiv. 100 Fcfa)</p>
                                                <p className="text-xl font-bold">{Math.floor(wholesalePerformance.equivalentUnitsSold)}</p>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            )}
                            {posPerformance.map(pos => (
                                <Card 
                                    key={pos.id} 
                                    className={cn(
                                        "flex flex-col cursor-pointer transition-all duration-200 hover:shadow-lg",
                                        activePosFilter === pos.id ? "ring-2 ring-primary shadow-lg" : "hover:ring-1 hover:ring-primary/50"
                                    )}
                                    onClick={() => setActivePosFilter(pos.id === activePosFilter ? null : pos.id)}
                                >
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
                </CollapsibleContent>
            </Collapsible>

            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div>
                            <CardTitle className="font-headline">
                                {activePosFilter 
                                    ? `Historique des Ventes: ${
                                        activePosFilter === 'wholesale' 
                                            ? "Commandes"
                                            : pointsOfSaleData?.find(p => p.id === activePosFilter)?.name
                                      }`
                                    : "Historique des Ventes (Tout)"
                                }
                            </CardTitle>
                            <CardDescription>
                                {activePosFilter 
                                    ? `Ventes pour la sélection actuelle.`
                                    : `Liste de toutes les ventes pour la période sélectionnée.`
                                }
                            </CardDescription>
                        </div>
                        {activePosFilter && (
                             <Button variant="outline" onClick={() => setActivePosFilter(null)}>
                                <History className="mr-2 h-4 w-4" />
                                Voir tous les historiques
                            </Button>
                        )}
                    </div>
                </CardHeader>
                <CardContent>
                     <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Date</TableHead>
                                <TableHead>Client / Point de Vente</TableHead>
                                <TableHead className="text-right">Total</TableHead>
                                <TableHead className="w-24 text-center">Statut</TableHead>
                                <TableHead className={cn("w-24", isReadOnly && "hidden")} />
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoadingSales && canAccessSales ? (
                                <TableRow><TableCell colSpan={5} className="text-center">Chargement de l'historique...</TableCell></TableRow>
                            ) : filteredSales.length > 0 ? (
                                filteredSales.map((sale) => (
                                    <Collapsible asChild key={sale.id}>
                                        <>
                                            <TableRow className={cn(sale.status === 'Cancelled' && 'text-muted-foreground bg-muted/30')}>
                                                <TableCell>{format(new Date(sale.date), 'dd/MM/yyyy')}</TableCell>
                                                <TableCell>{sale.type === 'wholesale' ? sale.customerName : sale.pointOfSaleName}</TableCell>
                                                <TableCell className={cn("text-right font-bold", sale.status === 'Cancelled' && 'line-through')}>{sale.total.toLocaleString('fr-FR')} Fcfa</TableCell>
                                                <TableCell className="text-center">
                                                    <Badge variant={sale.status === 'Paid' ? 'default' : sale.status === 'Cancelled' ? 'destructive' : 'secondary'}>
                                                        {sale.status === 'Paid' ? 'Payée' : sale.status}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className={cn("text-right", isReadOnly && "hidden")}>
                                                    <div className="flex items-center justify-end gap-0">
                                                        <CollapsibleTrigger asChild>
                                                            <Button variant="ghost" size="icon">
                                                                <ChevronDown className="h-4 w-4" />
                                                                <span className="sr-only">Voir détails</span>
                                                            </Button>
                                                        </CollapsibleTrigger>
                                                        {!isReadOnly && (
                                                            <DropdownMenu>
                                                                <DropdownMenuTrigger asChild>
                                                                    <Button variant="ghost" size="icon"><MoreHorizontal /></Button>
                                                                </DropdownMenuTrigger>
                                                                <DropdownMenuContent>
                                                                    <DropdownMenuItem onClick={() => openDialog(sale)} disabled={sale.status === 'Cancelled'}>
                                                                        <Edit className="mr-2 h-4 w-4" /> Modifier
                                                                    </DropdownMenuItem>
                                                                    <DropdownMenuItem onClick={() => handleCancelSale(sale.id)} disabled={sale.status === 'Cancelled'}>
                                                                        <Ban className="mr-2 h-4 w-4" /> Annuler
                                                                    </DropdownMenuItem>
                                                                    <AlertDialog>
                                                                        <AlertDialogTrigger asChild>
                                                                            <DropdownMenuItem onSelect={e => e.preventDefault()} className="text-destructive">
                                                                                <Trash2 className="mr-2 h-4 w-4" /> Supprimer
                                                                            </DropdownMenuItem>
                                                                        </AlertDialogTrigger>
                                                                        <AlertDialogContent>
                                                                            <AlertDialogHeader>
                                                                                <AlertDialogTitle>Êtes-vous sûr ?</AlertDialogTitle>
                                                                                <AlertDialogDescription>
                                                                                    Cette action est irréversible et supprimera définitivement cette vente.
                                                                                </AlertDialogDescription>
                                                                            </AlertDialogHeader>
                                                                            <AlertDialogFooter>
                                                                                <AlertDialogCancel>Retour</AlertDialogCancel>
                                                                                <AlertDialogAction onClick={() => handleDeleteSale(sale.id)}>Supprimer</AlertDialogAction>
                                                                            </AlertDialogFooter>
                                                                        </AlertDialogContent>
                                                                    </AlertDialog>
                                                                </DropdownMenuContent>
                                                            </DropdownMenu>
                                                        )}
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                            <CollapsibleContent asChild>
                                                <TableRow>
                                                    <TableCell colSpan={5} className="p-0">
                                                        <div className="p-4">
                                                            <h4 className="font-semibold text-sm mb-2 pl-12">Détail de la vente</h4>
                                                            <Table>
                                                                <TableHeader>
                                                                    <TableRow>
                                                                        <TableHead className="pl-12">Article</TableHead>
                                                                        <TableHead className="text-right">PU</TableHead>
                                                                        <TableHead className="text-right">Quantité</TableHead>
                                                                        <TableHead className="text-right pr-12">Total Article</TableHead>
                                                                    </TableRow>
                                                                </TableHeader>
                                                                <TableBody>
                                                                {sale.items.map((item, index) => (
                                                                    <TableRow key={`${sale.id}-${index}`} className="border-none">
                                                                        <TableCell className="pl-12">{item.name}</TableCell>
                                                                        <TableCell className="text-right">{item.unitPrice.toLocaleString('fr-FR')} Fcfa</TableCell>
                                                                        <TableCell className="text-right">{item.quantity}</TableCell>
                                                                        <TableCell className="text-right pr-12">{(item.quantity * item.unitPrice).toLocaleString('fr-FR')} Fcfa</TableCell>
                                                                    </TableRow>
                                                                ))}
                                                                </TableBody>
                                                            </Table>
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            </CollapsibleContent>
                                        </>
                                    </Collapsible>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={5} className="text-center h-24">
                                        Aucun historique de vente à afficher pour la sélection actuelle.
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
