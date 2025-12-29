
'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, PlusCircle, ChevronDown, Package, PackageCheck, XCircle, Users, Calendar as CalendarIcon, X, MoreHorizontal, Edit, Trash2 } from "lucide-react";
import Link from "next/link";
import { format, startOfToday, subDays } from "date-fns";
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
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import React, { useState, useEffect, useMemo } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useFirebase, useCollection, useMemoFirebase } from "@/firebase";
import { collection, addDoc, doc } from "firebase/firestore";
import type { Product, ProductionLog } from "@/lib/types";
import { addDocumentNonBlocking, updateDocumentNonBlocking, deleteDocumentNonBlocking } from "@/firebase/non-blocking-updates";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { useUserPermissions } from "@/lib/permissions";


export default function ProductionPage() {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const { userRole } = useUserPermissions();
    const isReadOnly = userRole === 'RAF';

    const productsQuery = useMemoFirebase(() => firestore ? collection(firestore, 'products') : null, [firestore]);
    const { data: productsData, isLoading: isLoadingProducts } = useCollection<Product>(productsQuery);

    const productionLogsQuery = useMemoFirebase(() => firestore ? collection(firestore, 'productionLogs') : null, [firestore]);
    const { data: productionData, isLoading: isLoadingProduction } = useCollection<ProductionLog>(productionLogsQuery);

    const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
    const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
    const [filterDate, setFilterDate] = useState<Date | undefined>();
    
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingLog, setEditingLog] = useState<ProductionLog | null>(null);

    const initialFormState = {
        date: new Date(),
        productName: '',
        quantityProduced: '',
        quantityFailed: '',
        quantityForStaff: ''
    };
    const [newLog, setNewLog] = useState(initialFormState);

    const productsMap = useMemo(() => {
        if (!productsData) return new Map<string, Product>();
        return new Map(productsData.map(p => [p.name, p]));
    }, [productsData]);


    const years = useMemo(() => {
        if (!productionData) return [new Date().getFullYear()];
        return Array.from(new Set(productionData.map(log => new Date(log.date).getFullYear()))).sort((a, b) => b - a);
    }, [productionData]);

    const months = [
        { value: 0, label: "Janvier" }, { value: 1, label: "Février" }, { value: 2, label: "Mars" },
        { value: 3, label: "Avril" }, { value: 4, label: "Mai" }, { value: 5, label: "Juin" },
        { value: 6, label: "Juillet" }, { value: 7, label: "Août" }, { value: 8, label: "Septembre" },
        { value: 9, label: "Octobre" }, { value: 10, label: "Novembre" }, { value: 11, label: "Décembre" },
    ];

    const filteredData = useMemo(() => {
        if (!productionData) return [];
        return productionData.filter(log => {
            const logDate = new Date(log.date);
            if (filterDate) {
                return logDate.toDateString() === filterDate.toDateString();
            }
            return logDate.getMonth() === selectedMonth && logDate.getFullYear() === selectedYear;
        });
    }, [productionData, selectedMonth, selectedYear, filterDate]);

    // Group by date
    const groupedByDate = useMemo(() => {
        return filteredData.reduce((acc, log) => {
            const date = new Date(log.date).toISOString().split('T')[0];
            if (!acc[date]) {
                acc[date] = [];
            }
            acc[date].push(log);
            return acc;
        }, {} as Record<string, ProductionLog[]>);
    }, [filteredData]);
    
    const totals = useMemo(() => {
        const standardUnitValue = 100;
        
        return filteredData.reduce((acc, log) => {
            const product = productsMap.get(log.productName);
            const price = product ? product.price : 0;
            
            if (price > 0) {
                const valueProduced = log.quantityProduced * price;
                const valueForSale = log.quantityForSale * price;
                const valueFailed = log.quantityFailed * price;
                const valueForStaff = log.quantityForStaff * price;

                acc.totalProduced += valueProduced / standardUnitValue;
                acc.totalForSale += valueForSale / standardUnitValue;
                acc.totalFailed += valueFailed / standardUnitValue;
                acc.totalForStaff += valueForStaff / standardUnitValue;
            }
            
            return acc;
        }, { totalProduced: 0, totalForSale: 0, totalFailed: 0, totalForStaff: 0 });
    }, [filteredData, productsMap]);
    
    const currentLogDetails = useMemo(() => editingLog || newLog, [editingLog, newLog]);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { id, value } = e.target;
        const stateSetter = editingLog ? setEditingLog : setNewLog;
        // @ts-ignore
        stateSetter(prev => ({...prev, [id]: value}));
    }

    const handleSelectChange = (value: string) => {
        const stateSetter = editingLog ? setEditingLog : setNewLog;
        // @ts-ignore
        stateSetter(prev => ({ ...prev, productName: value }));
    };

    const handleDateChange = (date: Date | undefined) => {
        if (!date) return;
        const stateSetter = editingLog ? setEditingLog : setNewLog;
        // @ts-ignore
        stateSetter(prev => ({ ...prev, date: date }));
    };

    const handleSaveReport = (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!firestore) return;
        
        const logDetails = editingLog || newLog;
        
        const produced = parseInt(logDetails.quantityProduced as string) || 0;
        const failed = parseInt(logDetails.quantityFailed as string) || 0;
        const staff = parseInt(logDetails.quantityForStaff as string) || 0;

        if (!logDetails.productName || produced <= 0) {
            toast({ variant: 'destructive', title: "Erreur", description: "Veuillez sélectionner un produit et entrer une quantité produite valide." });
            return;
        }

        const reportToSave: Omit<ProductionLog, 'id'> = {
            date: format(new Date(logDetails.date), 'yyyy-MM-dd'),
            productName: logDetails.productName,
            quantityProduced: produced,
            quantityFailed: failed,
            quantityForStaff: staff,
            quantityForSale: produced - failed - staff,
        };

        if (editingLog) {
            updateDocumentNonBlocking(doc(firestore, 'productionLogs', editingLog.id), reportToSave);
            toast({ title: "Succès", description: "Le rapport a été mis à jour." });
        } else {
            addDocumentNonBlocking(collection(firestore, 'productionLogs'), reportToSave);
            toast({ title: "Succès", description: "Le rapport a été ajouté." });
        }

        setIsDialogOpen(false);
    }
    
    const openDialog = (log: ProductionLog | null = null) => {
        if (log) {
            setEditingLog({
                ...log,
                date: new Date(log.date),
                quantityProduced: String(log.quantityProduced),
                quantityFailed: String(log.quantityFailed),
                quantityForStaff: String(log.quantityForStaff)
            });
        } else {
            setEditingLog(null);
            setNewLog(initialFormState);
        }
        setIsDialogOpen(true);
    };

    const handleDeleteLog = (logId: string) => {
        if (!firestore) return;
        deleteDocumentNonBlocking(doc(firestore, 'productionLogs', logId));
        toast({ title: "Supprimé", description: "Le rapport de production a été supprimé." });
    };


    return (
        <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <Button asChild variant="outline" size="icon">
                        <Link href="/">
                            <ArrowLeft className="h-4 w-4" />
                            <span className="sr-only">Retour</span>
                        </Link>
                    </Button>
                    <h1 className="text-3xl font-headline font-bold tracking-tight">Suivi de Production</h1>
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
                    {!isReadOnly && (
                        <Dialog open={isDialogOpen} onOpenChange={(open) => {
                            setIsDialogOpen(open);
                            if (!open) {
                                setEditingLog(null);
                                setNewLog(initialFormState);
                            }
                        }}>
                            <DialogTrigger asChild>
                                <Button className="w-full sm:w-auto" onClick={() => openDialog()}>
                                    <PlusCircle className="mr-2 h-4 w-4" />
                                    Ajouter un rapport
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="sm:max-w-[425px]">
                                <form onSubmit={handleSaveReport}>
                                    <DialogHeader>
                                        <DialogTitle className="font-headline">{editingLog ? 'Modifier le' : 'Ajouter un'} rapport de production</DialogTitle>
                                        <DialogDescription>
                                            Remplissez les détails ci-dessous. La quantité pour la vente sera calculée automatiquement.
                                        </DialogDescription>
                                    </DialogHeader>
                                    <div className="grid gap-4 py-4">
                                        <div className="grid grid-cols-4 items-center gap-4">
                                            <Label htmlFor="date" className="text-right">Date</Label>
                                            <Popover>
                                                <PopoverTrigger asChild>
                                                <Button
                                                    variant={"outline"}
                                                    className={cn(
                                                    "col-span-3 justify-start text-left font-normal",
                                                    !currentLogDetails.date && "text-muted-foreground"
                                                    )}
                                                >
                                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                                    {currentLogDetails.date ? format(new Date(currentLogDetails.date), "PPP", { locale: fr }) : <span>Choisir une date</span>}
                                                </Button>
                                                </PopoverTrigger>
                                                <PopoverContent className="w-auto p-0">
                                                <Calendar
                                                    mode="single"
                                                    selected={new Date(currentLogDetails.date)}
                                                    onSelect={handleDateChange}
                                                    initialFocus
                                                    locale={fr}
                                                />
                                                </PopoverContent>
                                            </Popover>
                                        </div>
                                        <div className="grid grid-cols-4 items-center gap-4">
                                            <Label htmlFor="productName" className="text-right">Produit</Label>
                                            <Select value={currentLogDetails.productName} onValueChange={handleSelectChange}>
                                                <SelectTrigger className="col-span-3">
                                                    <SelectValue placeholder="Sélectionnez un produit" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {isLoadingProducts ? (
                                                        <SelectItem value="loading" disabled>Chargement...</SelectItem>
                                                    ) : (
                                                        productsData?.map(product => (
                                                            <SelectItem key={product.id} value={product.name}>{product.name}</SelectItem>
                                                        ))
                                                    )}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="grid grid-cols-4 items-center gap-4">
                                            <Label htmlFor="quantityProduced" className="text-right">Total Produit</Label>
                                            <Input id="quantityProduced" type="number" placeholder="0" value={currentLogDetails.quantityProduced} onChange={handleInputChange} className="col-span-3" />
                                        </div>
                                        <div className="grid grid-cols-4 items-center gap-4">
                                            <Label htmlFor="quantityFailed" className="text-right">Ratés</Label>
                                            <Input id="quantityFailed" type="number" placeholder="0" value={currentLogDetails.quantityFailed} onChange={handleInputChange} className="col-span-3" />
                                        </div>
                                        <div className="grid grid-cols-4 items-center gap-4">
                                            <Label htmlFor="quantityForStaff" className="text-right">Pour le Personnel</Label>
                                            <Input id="quantityForStaff" type="number" placeholder="0" value={currentLogDetails.quantityForStaff} onChange={handleInputChange} className="col-span-3" />
                                        </div>
                                    </div>
                                    <DialogFooter>
                                        <Button type="submit">Enregistrer</Button>
                                    </DialogFooter>
                                </form>
                            </DialogContent>
                        </Dialog>
                    )}
                </div>
            </div>

             <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Production Totale</CardTitle>
                        <Package className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{Math.floor(totals.totalProduced)}</div>
                        <p className="text-xs text-muted-foreground">Équivalent unités de 100 Fcfa</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Production Vendable</CardTitle>
                        <PackageCheck className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{Math.floor(totals.totalForSale)}</div>
                         <p className="text-xs text-muted-foreground">Équivalent unités de 100 Fcfa</p>
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Produits Ratés</CardTitle>
                        <XCircle className="h-4 w-4 text-muted-foreground text-destructive" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-destructive">{Math.floor(totals.totalFailed)}</div>
                         <p className="text-xs text-muted-foreground">Équivalent unités de 100 Fcfa</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Pour le Personnel</CardTitle>
                        <Users className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{Math.floor(totals.totalForStaff)}</div>
                        <p className="text-xs text-muted-foreground">Équivalent unités de 100 Fcfa</p>
                    </CardContent>
                </Card>
            </div>

            <div className="space-y-4">
                {isLoadingProduction ? (
                    <Card><CardContent className="pt-6 text-center text-muted-foreground">Chargement des rapports...</CardContent></Card>
                ) : Object.keys(groupedByDate).length > 0 ? (
                    Object.entries(groupedByDate).sort(([dateA], [dateB]) => new Date(dateB).getTime() - new Date(dateA).getTime()).map(([date, logs]) => (
                        <Collapsible key={date} asChild defaultOpen>
                             <Card>
                                <div className="flex items-center p-4">
                                    <CollapsibleTrigger asChild>
                                        <div className="flex-1 cursor-pointer">
                                            <CardTitle className="font-headline text-lg">{format(new Date(date), 'EEEE, dd MMMM yyyy', { locale: fr })}</CardTitle>
                                            <CardDescription className="mt-1">Rapport de production pour cette journée.</CardDescription>
                                        </div>
                                    </CollapsibleTrigger>
                                    <CollapsibleTrigger asChild>
                                        <Button variant="ghost" size="icon" className="group">
                                            <ChevronDown className="h-5 w-5 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                                            <span className="sr-only">Voir les détails</span>
                                        </Button>
                                    </CollapsibleTrigger>
                                </div>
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
                                                    {!isReadOnly && <TableHead className="w-12"></TableHead>}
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
                                                        {!isReadOnly && (
                                                            <TableCell>
                                                                <DropdownMenu>
                                                                    <DropdownMenuTrigger asChild>
                                                                        <Button variant="ghost" size="icon"><MoreHorizontal /></Button>
                                                                    </DropdownMenuTrigger>
                                                                    <DropdownMenuContent>
                                                                        <DropdownMenuItem onClick={() => openDialog(log)}>
                                                                            <Edit className="mr-2 h-4 w-4" /> Modifier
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
                                                                                        Cette action est irréversible et supprimera définitivement ce rapport.
                                                                                    </AlertDialogDescription>
                                                                                </AlertDialogHeader>
                                                                                <AlertDialogFooter>
                                                                                    <AlertDialogCancel>Annuler</AlertDialogCancel>
                                                                                    <AlertDialogAction onClick={() => handleDeleteLog(log.id)}>Supprimer</AlertDialogAction>
                                                                                </AlertDialogFooter>
                                                                            </AlertDialogContent>
                                                                        </AlertDialog>
                                                                    </DropdownMenuContent>
                                                                </DropdownMenu>
                                                            </TableCell>
                                                        )}
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </CardContent>
                                </CollapsibleContent>
                            </Card>
                        </Collapsible>
                    ))
                ) : (
                    <Card>
                        <CardContent className="pt-6">
                            <p className="text-center text-muted-foreground">Aucun rapport de production trouvé pour {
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
