
'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, PlusCircle, ChevronDown, X, Building, Calendar as CalendarIcon, MoreHorizontal, Edit, Trash2 } from "lucide-react";
import Link from "next/link";
import { format, isToday, parseISO, subDays } from "date-fns";
import { fr } from "date-fns/locale";
import React, { useState, useMemo, useEffect } from "react";
import {
    Dialog,
    DialogTrigger,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useFirebase, useCollection, useMemoFirebase } from "@/firebase";
import { collection, query, doc } from "firebase/firestore";
import type { Product, PointOfSale, ProductionLog, DistributionLog, Sale } from "@/lib/types";
import { addDocumentNonBlocking, deleteDocumentNonBlocking, updateDocumentNonBlocking } from "@/firebase/non-blocking-updates";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { useUserPermissions } from "@/lib/permissions";


export default function DistributionPage() {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const { userRole } = useUserPermissions();
    const isReadOnly = userRole === 'RAF';
    const canAccessPosData = useMemo(() => ['Manager', 'Responsable PEC', 'RAF', 'Pointeur'].includes(userRole || ''), [userRole]);
    const canAccessSales = useMemo(() => ['Manager', 'Responsable PEC', 'RAF'].includes(userRole || ''), [userRole]);

    const productsQuery = useMemoFirebase(() => firestore ? collection(firestore, 'products') : null, [firestore]);
    const { data: productsData, isLoading: isLoadingProducts } = useCollection<Product>(productsQuery);

    const posQuery = useMemoFirebase(() => {
        if (!firestore || !canAccessPosData) return null;
        return collection(firestore, 'pointsOfSale');
    }, [firestore, canAccessPosData]);
    const { data: pointsOfSaleData, isLoading: isLoadingPos } = useCollection<PointOfSale>(posQuery);

    const distributionLogsQuery = useMemoFirebase(() => firestore ? collection(firestore, 'distributionLogs') : null, [firestore]);
    const { data: distributionData, isLoading: isLoadingDistribution } = useCollection<DistributionLog>(distributionLogsQuery);

    const productionLogsQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'productionLogs')) : null, [firestore]);
    const { data: productionData, isLoading: isLoadingProduction } = useCollection<ProductionLog>(productionLogsQuery);
    
    const salesQuery = useMemoFirebase(() => {
        if (!firestore || !canAccessSales) return null;
        return collection(firestore, 'orders');
    }, [firestore, canAccessSales]);
    const { data: salesData, isLoading: isLoadingSales } = useCollection<Sale>(salesQuery);

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingLog, setEditingLog] = useState<DistributionLog | null>(null);
    const [items, setItems] = useState([{ productName: '', quantity: '' }]);
    const [selectedPointOfSaleId, setSelectedPointOfSaleId] = useState('');
    const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
    const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
    const [dialogDate, setDialogDate] = useState(new Date().toISOString().substring(0, 10));
    const [filterDate, setFilterDate] = useState<Date | undefined>();

    const productsMap = useMemo(() => {
        if (!productsData) return new Map<string, Product>();
        return new Map(productsData.map(p => [p.name, p]));
    }, [productsData]);

    const years = useMemo(() => {
        if (!distributionData && !productionData) return [new Date().getFullYear()];
        const allLogs = [...(distributionData || []), ...(productionData || [])];
        if (allLogs.length === 0) return [new Date().getFullYear()];
        return Array.from(new Set(allLogs.map(log => new Date(log.date).getFullYear()))).sort((a, b) => b - a);
    }, [distributionData, productionData]);

    const months = [
        { value: 0, label: "Janvier" }, { value: 1, label: "Février" }, { value: 2, label: "Mars" },
        { value: 3, label: "Avril" }, { value: 4, label: "Mai" }, { value: 5, label: "Juin" },
        { value: 6, label: "Juillet" }, { value: 7, label: "Août" }, { value: 8, label: "Septembre" },
        { value: 9, label: "Octobre" }, { value: 10, label: "Novembre" }, { value: 11, label: "Décembre" },
    ];

    const filteredData = useMemo(() => {
        if (!distributionData) return [];
        return distributionData.filter(log => {
            const logDate = new Date(log.date);
            if(filterDate) {
                return logDate.toDateString() === filterDate.toDateString();
            }
            return logDate.getMonth() === selectedMonth && logDate.getFullYear() === selectedYear;
        });
    }, [distributionData, selectedMonth, selectedYear, filterDate]);

    const handleAddItem = () => {
        setItems([...items, { productName: '', quantity: '' }]);
    };

    const handleItemChange = (index: number, field: string, value: string) => {
        const newItems = [...items];
        // @ts-ignore
        newItems[index][field] = value;
        setItems(newItems);
    };

    const handleRemoveItem = (index: number) => {
        const newItems = items.filter((_, i) => i !== index);
        setItems(newItems);
    };

    const handleSaveDistribution = (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!firestore || !selectedPointOfSaleId) {
            toast({ variant: 'destructive', title: "Erreur", description: "Veuillez sélectionner un point de vente." });
            return;
        }

        const validItems = items
            .filter(item => item.productName && parseInt(item.quantity) > 0)
            .map(item => ({
                productName: item.productName,
                quantity: parseInt(item.quantity)
            }));
        
        for (const item of validItems) {
            const stock = availableStock[item.productName] ?? 0;
            if (item.quantity > stock) {
                toast({
                    variant: 'destructive',
                    title: 'Stock insuffisant',
                    description: `La quantité pour ${item.productName} (${item.quantity}) dépasse le stock disponible (${stock}).`,
                });
                return;
            }
        }

        if (validItems.length === 0) {
             toast({ variant: 'destructive', title: "Erreur", description: "Veuillez ajouter au moins un produit avec une quantité valide." });
            return;
        }

        const pointOfSale = pointsOfSaleData?.find(pos => pos.id === selectedPointOfSaleId);

        const distributionLogData = {
            date: dialogDate,
            pointOfSaleId: selectedPointOfSaleId,
            pointOfSaleName: pointOfSale?.name || 'Inconnu',
            items: validItems
        };

        if (editingLog) {
            updateDocumentNonBlocking(doc(firestore, 'distributionLogs', editingLog.id), distributionLogData);
            toast({ title: "Succès", description: "Le bon de distribution a été mis à jour." });
        } else {
            addDocumentNonBlocking(collection(firestore, 'distributionLogs'), distributionLogData);
            toast({ title: "Succès", description: "Le bon de distribution a été enregistré." });
        }

        setIsDialogOpen(false);
    };
    
     const openDialog = (logToEdit: DistributionLog | null = null) => {
        setEditingLog(logToEdit);
        if (logToEdit) {
            setSelectedPointOfSaleId(logToEdit.pointOfSaleId);
            setDialogDate(logToEdit.date);
            setItems(logToEdit.items.map(item => ({ productName: item.productName, quantity: String(item.quantity) })));
        } else {
            setSelectedPointOfSaleId('');
            setDialogDate(new Date().toISOString().substring(0, 10));
            setItems([{ productName: '', quantity: '' }]);
        }
        setIsDialogOpen(true);
    };

    const handleDeleteLog = (logId: string) => {
        if (!firestore) return;
        if (confirm("Êtes-vous sûr de vouloir supprimer ce bon de distribution ?")) {
            deleteDocumentNonBlocking(doc(firestore, 'distributionLogs', logId));
            toast({ title: "Supprimé", description: "Le bon de distribution a été supprimé." });
        }
    };


    const groupedByDate = useMemo(() => {
        if (!filteredData) return {};
        return filteredData.reduce((acc, log) => {
            const date = log.date;
            if (!acc[date]) {
                acc[date] = [];
            }
            acc[date].push(log);
            return acc;
        }, {} as Record<string, DistributionLog[]>);
    }, [filteredData]);
    
    const totalsByPOS = useMemo(() => {
        if (!filteredData || productsMap.size === 0) return {};
        const standardUnitValue = 100;

        return filteredData.reduce((acc, log) => {
            if (!acc[log.pointOfSaleName]) {
                acc[log.pointOfSaleName] = 0;
            }
            
            const distributionValue = log.items.reduce((sum, item) => {
                const product = productsMap.get(item.productName);
                const price = product ? product.price : 0;
                if (price > 0) {
                    return sum + (item.quantity * price);
                }
                return sum;
            }, 0);

            acc[log.pointOfSaleName] += distributionValue / standardUnitValue;
            return acc;
        }, {} as Record<string, number>);
    }, [filteredData, productsMap]);

    const availableStock = useMemo(() => {
        if (!productionData || !distributionData || (canAccessSales && !salesData) || !productsData) return {};
    
        const stock: Record<string, number> = {};
    
        // 1. Sum total production available for sale for each product
        productionData.forEach(p => {
            if (!stock[p.productName]) {
                stock[p.productName] = 0;
            }
            stock[p.productName] += p.quantityForSale;
        });
    
        // 2. Subtract all distributed items of this product to any POS
        distributionData.forEach(d => {
            // If we are editing a log, temporarily add back its items to the stock
            const isEditingThisLog = editingLog && editingLog.id === d.id;
            if (isEditingThisLog) return;

            d.items.forEach(item => {
                if (stock[item.productName] !== undefined) {
                    stock[item.productName] -= item.quantity;
                }
            });
        });
    
        // 3. Subtract all previously sold wholesale items of this product
        if (canAccessSales && salesData) {
            salesData.forEach(s => {
                if (s.type === 'wholesale') {
                    s.items.forEach(item => {
                        if (stock[item.name] !== undefined) {
                            stock[item.name] -= item.quantity;
                        }
                    });
                }
            });
        }
    
        return stock;
    }, [productionData, distributionData, salesData, productsData, editingLog, canAccessSales]);

    const allProducts = useMemo(() => {
        if (!productsData) return [];
        return Array.from(new Set(productsData.map(p => p.name))).sort();
    }, [productsData]);

    const isSaveDisabled = useMemo(() => {
        // Disable if no POS is selected or if there are no items
        if (!selectedPointOfSaleId || items.length === 0) {
            return true;
        }

        // Disable if any item's quantity exceeds available stock
        return items.some(item => {
            const quantity = parseInt(item.quantity);
            const stock = availableStock[item.productName] ?? 0;
            return isNaN(quantity) || quantity <= 0 || quantity > stock;
        });
    }, [items, availableStock, selectedPointOfSaleId]);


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
                    <h1 className="text-3xl font-headline font-bold tracking-tight">Gestion de la Distribution</h1>
                </div>
                 <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                     <Select value={String(selectedMonth)} onValueChange={(value) => setSelectedMonth(Number(value))} disabled={!!filterDate}>
                        <SelectTrigger className="w-full sm:w-[150px]">
                            <SelectValue placeholder="Mois" />
                        </SelectTrigger>
                        <SelectContent>
                            {months.map(month => (
                                <SelectItem key={month.value} value={String(month.value)}>{month.label}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                     <Select value={String(selectedYear)} onValueChange={(value) => setSelectedYear(Number(value))} disabled={!!filterDate}>
                        <SelectTrigger className="w-full sm:w-[100px]">
                            <SelectValue placeholder="Année" />
                        </SelectTrigger>
                        <SelectContent>
                            {years.map(year => (
                                <SelectItem key={year} value={String(year)}>{year}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Popover>
                        <PopoverTrigger asChild>
                        <Button
                            variant={"outline"}
                            className={cn(
                            "w-full justify-start text-left font-normal md:w-[240px]",
                            !filterDate && "text-muted-foreground"
                            )}
                        >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {filterDate ? format(filterDate, "PPP", { locale: fr }) : <span>Choisir une date</span>}
                        </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                        <Calendar
                            mode="single"
                            selected={filterDate}
                            onSelect={setFilterDate}
                            initialFocus
                            locale={fr}
                        />
                        </PopoverContent>
                    </Popover>
                     {filterDate && (
                        <Button variant="ghost" size="icon" onClick={() => setFilterDate(undefined)}>
                            <X className="h-4 w-4" />
                        </Button>
                    )}
                    </div>
                    </div>
            <div className="flex justify-end">
                {!isReadOnly && (
                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                        <DialogTrigger asChild>
                            <Button className="w-full sm:w-auto" onClick={() => openDialog()}>
                                <PlusCircle className="mr-2 h-4 w-4" />
                                Nouvelle Distribution
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-2xl">
                           <form onSubmit={handleSaveDistribution}>
                            <DialogHeader>
                                <DialogTitle className="font-headline">{editingLog ? "Modifier le" : "Créer un nouveau"} bon de distribution</DialogTitle>
                                <DialogDescription>
                                    Remplissez les détails pour enregistrer une nouvelle distribution de produits. Le stock disponible est basé sur la production vendable du jour.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="grid gap-4 py-4 max-h-[60vh] overflow-y-auto pr-4">
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="date" className="text-right">Date</Label>
                                    <Input id="date" type="date" value={dialogDate} onChange={(e) => setDialogDate(e.target.value)} className="col-span-3" />
                                </div>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="pos" className="text-right">Point de Vente</Label>
                                     <Select value={selectedPointOfSaleId} onValueChange={setSelectedPointOfSaleId}>
                                        <SelectTrigger className="col-span-3">
                                            <SelectValue placeholder="Sélectionnez un point de vente" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {isLoadingPos && <SelectItem value="loading" disabled>Chargement...</SelectItem>}
                                            {pointsOfSaleData?.map(pos => (
                                                <SelectItem key={pos.id} value={pos.id}>{pos.name}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="my-4 border-t"></div>
                                
                                <h3 className="font-medium text-lg mb-2">Produits à Distribuer</h3>
                                {items.map((item, index) => (
                                    <div key={index} className="grid grid-cols-12 items-center gap-2 border p-3 rounded-lg relative">
                                         <div className="col-span-7">
                                            <Label htmlFor={`itemName-${index}`} className="text-xs">Produit</Label>
                                            <Select
                                                value={item.productName}
                                                onValueChange={(value) => handleItemChange(index, 'productName', value)}
                                            >
                                                <SelectTrigger id={`itemName-${index}`}>
                                                    <SelectValue placeholder="Sélectionnez un produit" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {isLoadingProducts ? <SelectItem value="loading" disabled>Chargement...</SelectItem> : allProducts.map(product => {
                                                        const currentItemStock = (availableStock[product] || 0) + (editingLog?.items.find(i => i.productName === product)?.quantity || 0);
                                                        return (
                                                            <SelectItem key={product} value={product}>
                                                                {product} (Dispo: {availableStock[product] || 0})
                                                            </SelectItem>
                                                        )
                                                    })}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="col-span-4">
                                            <Label htmlFor={`quantity-${index}`} className="text-xs">Quantité</Label>
                                            <Input 
                                                id={`quantity-${index}`} 
                                                type="number" 
                                                placeholder="0"
                                                max={item.productName ? availableStock[item.productName] : undefined}
                                                value={item.quantity}
                                                onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                                                className={
                                                    item.productName && parseInt(item.quantity) > (availableStock[item.productName] || 0)
                                                    ? "border-destructive focus-visible:ring-destructive"
                                                    : ""
                                                }
                                            />
                                        </div>
                                        <div className="col-span-1 flex items-end">
                                            {items.length > 1 && (
                                                <Button type="button" variant="ghost" size="icon" onClick={() => handleRemoveItem(index)} className="text-destructive h-8 w-8">
                                                    <X className="h-4 w-4" />
                                                </Button>
                                            )}
                                        </div>
                                         {item.productName && parseInt(item.quantity) > (availableStock[item.productName] || 0) && (
                                            <p className="col-span-12 text-xs text-destructive mt-1">
                                                La quantité dépasse le stock vendable disponible ({availableStock[item.productName] || 0}).
                                            </p>
                                        )}
                                    </div>
                                ))}
                                 <Button type="button" variant="outline" onClick={handleAddItem}>
                                    <PlusCircle className="mr-2 h-4 w-4" />
                                    Ajouter un produit
                                </Button>
                            </div>
                            <DialogFooter>
                                <Button type="submit" disabled={isSaveDisabled}>Enregistrer</Button>
                            </DialogFooter>
                           </form>
                        </DialogContent>
                    </Dialog>
                )}
                </div>
            
            <Collapsible>
                <CollapsibleTrigger asChild>
                    <div className="flex w-full items-center justify-center">
                        <Button variant="outline" className="w-full md:w-auto">
                            Afficher les totaux par point de vente
                            <ChevronDown className="ml-2 h-4 w-4" />
                        </Button>
                    </div>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-6">
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {Object.entries(totalsByPOS).map(([posName, total]) => (
                            <Card key={posName}>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">{posName}</CardTitle>
                                    <Building className="h-4 w-4 text-muted-foreground" />
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold">{Math.floor(total)}</div>
                                    <p className="text-xs text-muted-foreground">Équivalent unités de 100 Fcfa</p>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </CollapsibleContent>
            </Collapsible>


            <div className="space-y-4 pt-6">
                {isLoadingDistribution ? (
                     <Card><CardContent className="pt-6 text-center text-muted-foreground">Chargement...</CardContent></Card>
                ): Object.keys(groupedByDate).length > 0 ? (Object.entries(groupedByDate).sort(([dateA], [dateB]) => new Date(dateB).getTime() - new Date(dateA).getTime()).map(([date, logs]) => (
                    <Collapsible key={date} asChild defaultOpen>
                        <Card>
                             <div className="flex items-center p-4">
                                <CollapsibleTrigger asChild>
                                    <div className="flex-1 cursor-pointer group">
                                        <div className="flex items-center">
                                            <h3 className="font-headline text-lg">{format(new Date(date), 'EEEE, dd MMMM yyyy', { locale: fr })}</h3>
                                            <ChevronDown className="h-4 w-4 ml-2 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                                        </div>
                                        <p className="text-sm text-muted-foreground">Bons de distribution pour cette journée.</p>
                                    </div>
                                </CollapsibleTrigger>
                            </div>
                            <CollapsibleContent>
                                <CardContent className="space-y-2 pt-0">
                                    {logs.map((log) => {
                                        const isModifiable = !isReadOnly;
                                        return (
                                        <Collapsible key={log.id} className="border-t first:border-t-0 group">
                                            <div className="flex w-full justify-between items-center p-2">
                                                <CollapsibleTrigger asChild>
                                                    <div className="flex-1 flex items-center cursor-pointer hover:bg-muted/50 rounded-md p-2">
                                                        <p className="font-semibold text-primary">{log.pointOfSaleName}</p>
                                                        <ChevronDown className="h-4 w-4 ml-2 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                                                    </div>
                                                </CollapsibleTrigger>
                                                {isModifiable && (
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button variant="ghost" size="icon"><MoreHorizontal /></Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent>
                                                            <DropdownMenuItem onClick={() => openDialog(log)}><Edit className="mr-2 h-4 w-4" /> Modifier</DropdownMenuItem>
                                                            <DropdownMenuItem onClick={() => handleDeleteLog(log.id)} className="text-destructive"><Trash2 className="mr-2 h-4 w-4" /> Supprimer</DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                )}
                                            </div>
                                            <CollapsibleContent className="px-4">
                                                <Table>
                                                    <TableHeader>
                                                        <TableRow>
                                                            <TableHead>Produit</TableHead>
                                                            <TableHead className="text-right">Quantité</TableHead>
                                                        </TableRow>
                                                    </TableHeader>
                                                    <TableBody>
                                                        {log.items.map((item, index) => (
                                                            <TableRow key={index}>
                                                                <TableCell>{item.productName}</TableCell>
                                                                <TableCell className="text-right">{item.quantity}</TableCell>
                                                            </TableRow>
                                                        ))}
                                                    </TableBody>
                                                </Table>
                                            </CollapsibleContent>
                                        </Collapsible>
                                        )}
                                    )}
                                </CardContent>
                            </CollapsibleContent>
                        </Card>
                    </Collapsible>
                ))) : (
                     <Card>
                        <CardContent className="pt-6">
                            <p className="text-center text-muted-foreground">Aucune distribution trouvée pour {
                                filterDate 
                                ? format(filterDate, "PPP", { locale: fr })
                                : `${months.find(m => m.value === selectedMonth)?.label} ${selectedYear}`
                            }.</p>
                        </CardContent>
                    </Card>
                )}
            </div>
        </div>
    );
}

    
