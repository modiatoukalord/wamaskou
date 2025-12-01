'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { DollarSign, PlusCircle, ArrowLeft, ChevronDown, X, Calendar as CalendarIcon } from "lucide-react";
import Link from "next/link";
import React, { useState, useMemo, useEffect } from "react";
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
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Sale, PointOfSale, Product } from "@/lib/types";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { useFirebase, useCollection, useMemoFirebase } from "@/firebase";
import { collection, query, where } from "firebase/firestore";
import { addDocumentNonBlocking } from "@/firebase/non-blocking-updates";


export default function SalesPage() {
    const { firestore } = useFirebase();

    const salesQuery = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'orders'));
    }, [firestore]);
    const { data: salesData, isLoading: isLoadingSales } = useCollection<Sale>(salesQuery);

    const posQuery = useMemoFirebase(() => firestore ? collection(firestore, 'pointsOfSale') : null, [firestore]);
    const { data: pointsOfSaleData, isLoading: isLoadingPos } = useCollection<PointOfSale>(posQuery);

    const productsQuery = useMemoFirebase(() => firestore ? collection(firestore, 'products') : null, [firestore]);
    const { data: productsData, isLoading: isLoadingProducts } = useCollection<Product>(productsQuery);

    const productsMap = useMemo(() => {
        if (!productsData) return new Map<string, Product>();
        return new Map(productsData.map(p => [p.name, p]));
    }, [productsData]);


    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterDate, setFilterDate] = useState<Date | undefined>();
    
    const initialSaleState = { 
        type: 'wholesale' as Sale['type'], 
        pointOfSaleId: '', 
        customerName: '', 
        status: 'Pending' as Sale['status'],
    };
    const [newSale, setNewSale] = useState(initialSaleState);
    const [items, setItems] = useState([{ name: '', quantity: 1, unitPrice: '' }]);

    const filteredSales = useMemo(() => {
        if (!salesData) return [];
        return salesData.filter(sale => {
            const saleDate = new Date(sale.date);
            const matchesDate = !filterDate || saleDate.toDateString() === filterDate.toDateString();
            
            const clientName = sale.type === 'wholesale' ? sale.customerName || '' : sale.pointOfSaleName || '';
            const matchesSearch = clientName.toLowerCase().includes(searchTerm.toLowerCase());

            return matchesDate && matchesSearch;
        });
    }, [searchTerm, filterDate, salesData]);

    const wholesaleOrders = filteredSales.filter(sale => sale.type === 'wholesale');
    const posSales = filteredSales.filter(sale => sale.type === 'pos');

    const todayRevenue = salesData
        ?.filter(sale => new Date(sale.date).toDateString() === new Date().toDateString() && sale.status === 'Paid')
        .reduce((sum, sale) => sum + sale.total, 0) || 0;

    const monthRevenue = salesData
        ?.filter(sale => new Date(sale.date).getMonth() === new Date().getMonth() && sale.status === 'Paid')
        .reduce((sum, sale) => sum + sale.total, 0) || 0;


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
        const newItems = items.filter((_, i) => i !== index);
        setItems(newItems);
    };

    const handleAddSale = () => {
        if (!firestore) return;

        const total = items.reduce((sum, item) => sum + item.quantity * (parseFloat(item.unitPrice) || 0), 0);
        
        const saleToSave: Omit<Sale, 'id' | 'customerName' | 'pointOfSaleId' | 'pointOfSaleName'> = {
            date: new Date().toISOString(),
            total,
            items: items.map(i => ({...i, unitPrice: parseFloat(i.unitPrice) || 0})),
            type: newSale.type,
            status: newSale.status,
        };
        
        let finalSale: Omit<Sale, 'id'>;

        if (newSale.type === 'wholesale') {
            finalSale = {
                ...saleToSave,
                customerName: newSale.customerName,
            };
        } else if (newSale.type === 'pos') {
            const pointOfSale = pointsOfSaleData?.find(pos => pos.id === newSale.pointOfSaleId);
            finalSale = {
                ...saleToSave,
                pointOfSaleId: newSale.pointOfSaleId,
                pointOfSaleName: pointOfSale?.name || 'Inconnu',
            };
        } else {
             finalSale = saleToSave;
        }


        addDocumentNonBlocking(collection(firestore, 'orders'), finalSale);

        setItems([{ name: '', quantity: 1, unitPrice: '' }]);
        setNewSale(initialSaleState);
        setIsDialogOpen(false);
    }
    
    const SalesTable = ({ sales, isLoading }: { sales: Sale[], isLoading: boolean }) => (
         <Table>
            <TableHeader>
                <TableRow>
                    <TableHead className="w-[120px]">ID Commande</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Client / Point de Vente</TableHead>
                    <TableHead className="text-center">Statut</TableHead>
                    <TableHead className="text-right">Total Commande</TableHead>
                    <TableHead className="w-12" />
                </TableRow>
            </TableHeader>
            <TableBody>
                {isLoading && <TableRow><TableCell colSpan={6} className="text-center">Chargement...</TableCell></TableRow>}
                {!isLoading && sales.length === 0 && <TableRow><TableCell colSpan={6} className="text-center">Aucune vente trouvée.</TableCell></TableRow>}
                {!isLoading && sales.map((sale) => (
                    <Collapsible asChild key={sale.id}>
                        <React.Fragment>
                            <TableRow>
                                <TableCell className="font-medium">{sale.id.substring(0,6)}...</TableCell>
                                <TableCell>{format(new Date(sale.date), 'dd/MM/yyyy')}</TableCell>
                                <TableCell>{sale.type === 'wholesale' ? sale.customerName : sale.pointOfSaleName}</TableCell>
                                <TableCell className="text-center">
                                    <Badge variant={sale.status === 'Paid' ? 'default' : sale.status === 'Pending' ? 'secondary' : 'destructive'}
                                        className="capitalize">
                                        {sale.status === 'Paid' ? 'Payé' : sale.status === 'Pending' ? 'En attente' : 'Annulé'}
                                    </Badge>
                                </TableCell>
                                <TableCell className="text-right font-bold">{sale.total.toFixed(2)} Fcfa</TableCell>
                                <TableCell>
                                    <CollapsibleTrigger asChild>
                                        <Button variant="ghost" size="icon">
                                            <ChevronDown className="h-4 w-4" />
                                            <span className="sr-only">Voir détails</span>
                                        </Button>
                                    </CollapsibleTrigger>
                                </TableCell>
                            </TableRow>
                            <CollapsibleContent asChild>
                                <tr className="bg-muted/50">
                                    <TableCell colSpan={6} className="p-0">
                                        <div className="p-4">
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
                                                        <TableCell className="text-right">{item.unitPrice.toFixed(2)} Fcfa</TableCell>
                                                        <TableCell className="text-right">{item.quantity}</TableCell>
                                                        <TableCell className="text-right pr-12">{(item.quantity * item.unitPrice).toFixed(2)} Fcfa</TableCell>
                                                    </TableRow>
                                                ))}
                                                </TableBody>
                                            </Table>
                                        </div>
                                    </TableCell>
                                </tr>
                            </CollapsibleContent>
                        </React.Fragment>
                    </Collapsible>
                ))}
            </TableBody>
        </Table>
    );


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
                 <Dialog open={isDialogOpen} onOpenChange={(open) => {
                     setIsDialogOpen(open);
                     if (!open) {
                        setItems([{ name: '', quantity: 1, unitPrice: '' }]);
                        setNewSale(initialSaleState);
                     }
                 }}>
                    <DialogTrigger asChild>
                        <Button>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Ajouter une vente
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-xl">
                        <DialogHeader>
                            <DialogTitle className="font-headline">Enregistrer une nouvelle vente</DialogTitle>
                            <DialogDescription>
                                Remplissez les détails de la vente ci-dessous.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 py-4 max-h-[60vh] overflow-y-auto pr-4">
                             <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="saleType" className="text-right">Type de Vente</Label>
                                <Select value={newSale.type} onValueChange={(value: Sale['type']) => setNewSale(p => ({...p, type: value}))}>
                                    <SelectTrigger className="col-span-3">
                                        <SelectValue placeholder="Sélectionnez un type" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="wholesale">Commande</SelectItem>
                                        <SelectItem value="pos">Vente en Point de Vente</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            {newSale.type === 'pos' && (
                             <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="pos" className="text-right">Point de Vente</Label>
                                <Select value={newSale.pointOfSaleId} onValueChange={(value) => setNewSale(p => ({...p, pointOfSaleId: value}))}>
                                    <SelectTrigger className="col-span-3">
                                        <SelectValue placeholder="Sélectionnez un point de vente" />
                                    </SelectTrigger>
                                    <SelectContent>
                                       {(pointsOfSaleData || []).map(pos => (
                                          <SelectItem key={pos.id} value={pos.id}>{pos.name}</SelectItem>
                                       ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            )}
                            {newSale.type === 'wholesale' && (
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="customerName" className="text-right">Client</Label>
                                <Input id="customerName" placeholder="Nom du client (si commande)" className="col-span-3" value={newSale.customerName} onChange={(e) => setNewSale(p => ({...p, customerName: e.target.value}))}/>
                            </div>
                            )}

                            <div className="my-4 border-t"></div>
                            
                            <h3 className="font-medium text-lg mb-2">Articles</h3>
                            {items.map((item, index) => (
                                <div key={index} className="grid grid-cols-12 items-center gap-2 border p-3 rounded-lg relative">
                                     <div className="col-span-5">
                                        <Label htmlFor={`itemName-${index}`} className="text-xs">Article</Label>
                                        <Select
                                            value={item.name}
                                            onValueChange={(value) => handleItemChange(index, 'name', value)}
                                        >
                                            <SelectTrigger id={`itemName-${index}`}>
                                                <SelectValue placeholder="Sélectionnez un produit" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {isLoadingProducts ? <SelectItem value="loading" disabled>Chargement...</SelectItem> : productsData?.map(product => (
                                                    <SelectItem key={product.id} value={product.name}>{product.name}</SelectItem>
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
                                    <div className="col-span-1 flex items-end">
                                        {items.length > 1 && (
                                            <Button variant="ghost" size="icon" onClick={() => handleRemoveItem(index)} className="text-destructive h-8 w-8">
                                                <X className="h-4 w-4" />
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            ))}
                             <Button variant="outline" onClick={handleAddItem}>
                                <PlusCircle className="mr-2 h-4 w-4" />
                                Ajouter un article
                            </Button>
                        </div>
                        <DialogFooter>
                            <Button type="button" onClick={handleAddSale}>Enregistrer la vente</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Revenu d'aujourd'hui (Total)</CardTitle>
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{todayRevenue.toFixed(2)} Fcfa</div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Revenu de ce mois (Total)</CardTitle>
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{monthRevenue.toFixed(2)} Fcfa</div>
                    </CardContent>
                </Card>
            </div>

            <Card>
                 <Tabs defaultValue="wholesale">
                    <CardHeader className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                        <TabsList className="grid w-full grid-cols-2 md:w-auto">
                            <TabsTrigger value="wholesale">Commande</TabsTrigger>
                            <TabsTrigger value="pos">Ventes par Point de Vente</TabsTrigger>
                        </TabsList>
                        <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
                            <Input
                                placeholder="Filtrer par client/PdV..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full md:w-auto"
                            />
                            <Popover>
                                <PopoverTrigger asChild>
                                <Button
                                    variant={"outline"}
                                    className={cn(
                                    "w-full justify-start text-left font-normal md:w-auto",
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
                                <Button variant="ghost" onClick={() => setFilterDate(undefined)}>
                                    <X className="mr-2 h-4 w-4" />
                                    Effacer
                                </Button>
                            )}
                        </div>
                    </CardHeader>
                    <CardContent>
                        <TabsContent value="wholesale">
                            <SalesTable sales={wholesaleOrders} isLoading={isLoadingSales} />
                        </TabsContent>
                        <TabsContent value="pos">
                           <SalesTable sales={posSales} isLoading={isLoadingSales} />
                        </TabsContent>
                    </CardContent>
                </Tabs>
            </Card>
        </div>
    );
}

    



