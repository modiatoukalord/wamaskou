
'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, Landmark, Send, DollarSign, X, MoreHorizontal, Edit, Trash2, ChevronDown, Check, ChevronsUpDown } from "lucide-react";
import Link from "next/link";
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
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { StaffMember, PayrollTransaction, AccountType } from "@/lib/types";
import { useState, useMemo, useEffect } from "react";
import { format, subDays } from "date-fns";
import { useFirebase, useCollection, useMemoFirebase } from "@/firebase";
import { collection, doc } from "firebase/firestore";
import { addDocumentNonBlocking, deleteDocumentNonBlocking, updateDocumentNonBlocking } from "@/firebase/non-blocking-updates";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useUserPermissions } from "@/lib/permissions";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from "@/components/ui/command";
import { cn } from "@/lib/utils";

const accountTypes: AccountType[] = ['Caisse', 'Banque', 'Espèce'];

export default function PayrollPage() {
  const { firestore } = useFirebase();
  const { toast } = useToast();
  const { userRole, isLoading: isPermissionsLoading } = useUserPermissions();
  const isManager = userRole === 'Manager';
  const canManagePayroll = useMemo(() => ['Manager', 'Responsable PEC'].includes(userRole || ''), [userRole]);
  const canViewPayrollDetails = useMemo(() => ['Manager', 'Responsable PEC', 'RAF'].includes(userRole || ''), [userRole]);
  const isReadOnly = !canManagePayroll && userRole === 'RAF';

  const employeesQuery = useMemoFirebase(() => {
    if (!firestore || !canViewPayrollDetails) return null;
    return collection(firestore, 'employees');
  }, [firestore, canViewPayrollDetails]);
  const { data: staffData, isLoading: isLoadingStaff } = useCollection<StaffMember>(employeesQuery);

  const payrollQuery = useMemoFirebase(() => firestore ? collection(firestore, 'payrollTransactions') : null, [firestore]);
  const { data: payrollTransactions, isLoading: isLoadingPayroll } = useCollection<PayrollTransaction>(payrollQuery);

  const totalMonthlyPayroll = staffData?.reduce((sum, staff) => sum + (staff.monthlySalary || 0), 0) || 0; 
  
  const [isPayDialogOpen, setIsPayDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null);
  const [editingTransaction, setEditingTransaction] = useState<PayrollTransaction | null>(null);

  const [paymentAmount, setPaymentAmount] = useState<number | string>('');
  const [paymentNote, setPaymentNote] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().substring(0, 10));
  const [paymentAccount, setPaymentAccount] = useState<AccountType>('Banque');

  const [filterEmployeeId, setFilterEmployeeId] = useState<string | null>(null);
  const [isComboBoxOpen, setIsComboBoxOpen] = useState(false);

  const totalPaidThisMonth = useMemo(() => {
    if (!payrollTransactions) return 0;
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    return payrollTransactions
      .filter(tx => {
        const txDate = new Date(tx.date);
        return txDate.getMonth() === currentMonth && txDate.getFullYear() === currentYear;
      })
      .reduce((sum, tx) => sum + tx.amount, 0);
  }, [payrollTransactions]);

  const filteredTransactions = useMemo(() => {
    if (!payrollTransactions) return [];
    const sortedTransactions = [...payrollTransactions].sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    if (!filterEmployeeId) return sortedTransactions;
    return sortedTransactions.filter(tx => tx.staffId === filterEmployeeId);
  }, [payrollTransactions, filterEmployeeId]);


  const handlePayClick = (staff: StaffMember) => {
    setSelectedStaff(staff);
    setPaymentAmount(staff.monthlySalary || 0);
    setPaymentNote('');
    setPaymentDate(new Date().toISOString().substring(0, 10));
    setPaymentAccount('Banque');
    setIsPayDialogOpen(true);
  };
  
  const handleConfirmPayment = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!firestore || !selectedStaff) return;
    
    const amount = Number(paymentAmount);
    if(isNaN(amount) || amount <= 0) {
      toast({ variant: 'destructive', title: "Erreur", description: "Veuillez entrer un montant de paiement valide." });
      return;
    }

    const transaction: Omit<PayrollTransaction, 'id'> = {
      staffId: selectedStaff.id,
      staffName: selectedStaff.name,
      date: paymentDate,
      amount: amount,
      note: paymentNote,
      account: paymentAccount,
    };

    addDocumentNonBlocking(collection(firestore, 'payrollTransactions'), transaction);
    toast({ title: "Succès", description: `Paiement de ${amount.toLocaleString('fr-FR')} Fcfa enregistré pour ${selectedStaff.name}.` });
    
    setIsPayDialogOpen(false);
  };
  
  const handleEditClick = (transaction: PayrollTransaction) => {
    setEditingTransaction(transaction);
    setIsEditDialogOpen(true);
  };

  const handleUpdateTransaction = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!firestore || !editingTransaction) return;

    const amount = Number(editingTransaction.amount);
     if(isNaN(amount) || amount <= 0) {
      toast({ variant: 'destructive', title: "Erreur", description: "Veuillez entrer un montant de paiement valide." });
      return;
    }

    const transactionToUpdate = {
        amount: amount,
        note: editingTransaction.note || '',
        date: editingTransaction.date,
        account: editingTransaction.account,
    };

    updateDocumentNonBlocking(doc(firestore, 'payrollTransactions', editingTransaction.id), transactionToUpdate);
    toast({ title: "Mise à jour réussie", description: "La transaction a été mise à jour." });
    
    setIsEditDialogOpen(false);
    setEditingTransaction(null);
  };
  
  const handleDeleteTransaction = (transactionId: string) => {
    if (!firestore) return;
    deleteDocumentNonBlocking(doc(firestore, 'payrollTransactions', transactionId));
    toast({ title: "Suppression réussie", description: "La transaction a été supprimée." });
  };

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
            <h1 className="text-3xl font-headline font-bold tracking-tight">Gestion de la Paie</h1>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Masse Salariale Mensuelle (Estimée)</CardTitle>
                <Landmark className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold">{totalMonthlyPayroll.toLocaleString('fr-FR')} Fcfa</div>
                <p className="text-xs text-muted-foreground">Basé sur les salaires mensuels saisis.</p>
            </CardContent>
        </Card>
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Paiements de ce mois</CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold">{totalPaidThisMonth.toLocaleString('fr-FR')} Fcfa</div>
                <p className="text-xs text-muted-foreground">Total des paiements de salaires déjà effectués ce mois-ci.</p>
            </CardContent>
        </Card>
      </div>

      <Collapsible asChild>
        <Card>
          <CollapsibleTrigger className="w-full group">
            <CardHeader className="flex flex-row items-center justify-between cursor-pointer">
              <div>
                <CardTitle className="font-headline">Détails de la Paie par Employé</CardTitle>
                <CardDescription>Salaires et taux pour la période actuelle.</CardDescription>
              </div>
              <ChevronDown className="h-4 w-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent>
              <Dialog open={isPayDialogOpen} onOpenChange={setIsPayDialogOpen}>
                    <Table>
                        <TableHeader>
                        <TableRow>
                            <TableHead>Nom</TableHead>
                            <TableHead>Rôle</TableHead>
                            <TableHead className="text-right">Volume Horaire</TableHead>
                            <TableHead className="text-right">Salaire Mensuel</TableHead>
                            {!isReadOnly && <TableHead className="text-center">Actions</TableHead>}
                        </TableRow>
                        </TableHeader>
                        <TableBody>
                        {isPermissionsLoading || isLoadingStaff ? (
                          <TableRow><TableCell colSpan={5} className="text-center">Chargement...</TableCell></TableRow>
                        ) : staffData && canViewPayrollDetails ? (staffData.map((staff) => (
                            <TableRow key={staff.id}>
                            <TableCell className="font-medium">{staff.name}</TableCell>
                            <TableCell>{staff.role}</TableCell>
                            <TableCell className="text-right">{staff.contractHours ? `${staff.contractHours}h/mois` : 'N/A'}</TableCell>
                            <TableCell className="text-right font-medium">{staff.monthlySalary ? `${staff.monthlySalary.toLocaleString('fr-FR')} Fcfa` : 'N/A'}</TableCell>
                            {!isReadOnly && (
                              <TableCell className="text-center">
                                  <DialogTrigger asChild>
                                      <Button variant="outline" size="sm" onClick={() => handlePayClick(staff)}>
                                          <Send className="mr-2 h-3 w-3" />
                                          Payer
                                      </Button>
                                  </DialogTrigger>
                              </TableCell>
                            )}
                            </TableRow>
                        ))) : (
                            <TableRow>
                                <TableCell colSpan={5} className="text-center text-muted-foreground h-24">Vous n'avez pas la permission de voir ces données.</TableCell>
                            </TableRow>
                        )}
                        </TableBody>
                    </Table>
                    <DialogContent>
                        <form onSubmit={handleConfirmPayment}>
                            <DialogHeader>
                                <DialogTitle className="font-headline">Payer {selectedStaff?.name}</DialogTitle>
                                <DialogDescription>
                                    Confirmez le montant du paiement et ajoutez une note si nécessaire.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="grid gap-4 py-4">
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="amount" className="text-right">Montant</Label>
                                    <Input id="amount" type="number" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} className="col-span-3" />
                                </div>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="date" className="text-right">Date</Label>
                                    <Input id="date" type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className="col-span-3" />
                                </div>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="note" className="text-right">Note</Label>
                                    <Input id="note" placeholder="ex: Avance sur salaire" value={paymentNote} onChange={(e) => setPaymentNote(e.target.value)} className="col-span-3" />
                                </div>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="account" className="text-right">Compte</Label>
                                    <Select value={paymentAccount} onValueChange={(value: AccountType) => setPaymentAccount(value)}>
                                        <SelectTrigger className="col-span-3">
                                            <SelectValue placeholder="Sélectionnez un compte" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {accountTypes.map(acc => (
                                                <SelectItem key={acc} value={acc}>{acc}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                            <DialogFooter>
                                <Button type="submit">Confirmer le paiement</Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
              </Dialog>
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>
      
      <Card>
        <CardHeader>
            <div className="flex justify-between items-center">
                <div>
                    <CardTitle className="font-headline">Historique des Transactions de Paie</CardTitle>
                    <CardDescription>Liste des derniers paiements effectués.</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                    <Popover open={isComboBoxOpen} onOpenChange={setIsComboBoxOpen}>
                        <PopoverTrigger asChild>
                            <Button
                            variant="outline"
                            role="combobox"
                            aria-expanded={isComboBoxOpen}
                            className="w-[250px] justify-between"
                            disabled={!canViewPayrollDetails}
                            >
                            {filterEmployeeId
                                ? staffData?.find((staff) => staff.id === filterEmployeeId)?.name
                                : "Filtrer par employé..."}
                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-[250px] p-0">
                            <Command>
                            <CommandInput placeholder="Rechercher un employé..." />
                            <CommandEmpty>Aucun employé trouvé.</CommandEmpty>
                            <CommandGroup>
                                <CommandItem
                                    value="all"
                                    onSelect={() => {
                                        setFilterEmployeeId(null);
                                        setIsComboBoxOpen(false);
                                    }}
                                >
                                    <Check
                                        className={cn(
                                            "mr-2 h-4 w-4",
                                            !filterEmployeeId ? "opacity-100" : "opacity-0"
                                        )}
                                    />
                                    Tous les employés
                                </CommandItem>
                                {staffData?.map((staff) => (
                                <CommandItem
                                    key={staff.id}
                                    value={staff.name}
                                    onSelect={() => {
                                        setFilterEmployeeId(staff.id);
                                        setIsComboBoxOpen(false);
                                    }}
                                >
                                    <Check
                                    className={cn(
                                        "mr-2 h-4 w-4",
                                        filterEmployeeId === staff.id ? "opacity-100" : "opacity-0"
                                    )}
                                    />
                                    {staff.name}
                                </CommandItem>
                                ))}
                            </CommandGroup>
                            </Command>
                        </PopoverContent>
                    </Popover>
                     {filterEmployeeId && (
                        <Button variant="ghost" onClick={() => setFilterEmployeeId(null)}>
                            <X className="mr-2 h-4 w-4" />
                            Effacer
                        </Button>
                    )}
                </div>
            </div>
        </CardHeader>
        <CardContent>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Employé</TableHead>
                        <TableHead>Compte</TableHead>
                        <TableHead>Note</TableHead>
                        <TableHead className="text-right">Montant</TableHead>
                        {!isReadOnly && <TableHead className="w-[80px] text-center">Actions</TableHead>}
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {isLoadingPayroll ? (
                      <TableRow><TableCell colSpan={6} className="text-center">Chargement...</TableCell></TableRow>
                    ) : (filteredTransactions || []).map((tx) => (
                        <TableRow key={tx.id}>
                            <TableCell>{format(new Date(tx.date), 'dd/MM/yyyy')}</TableCell>
                            <TableCell className="font-medium">{tx.staffName}</TableCell>
                             <TableCell>
                                <Badge variant="outline">{tx.account}</Badge>
                            </TableCell>
                            <TableCell className="text-muted-foreground">{tx.note}</TableCell>
                            <TableCell className="text-right">{tx.amount.toLocaleString('fr-FR')} Fcfa</TableCell>
                            {!isReadOnly && (
                              <TableCell className="text-center">
                                  <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                          <Button variant="ghost" size="icon"><MoreHorizontal /></Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent>
                                          <DropdownMenuItem onClick={() => handleEditClick(tx)}><Edit className="mr-2 h-4 w-4" /> Modifier</DropdownMenuItem>
                                          <AlertDialog>
                                              <AlertDialogTrigger asChild>
                                                  <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive"><Trash2 className="mr-2 h-4 w-4" /> Supprimer</DropdownMenuItem>
                                              </AlertDialogTrigger>
                                              <AlertDialogContent>
                                                  <AlertDialogHeader>
                                                      <AlertDialogTitle>Êtes-vous sûr ?</AlertDialogTitle>
                                                      <AlertDialogDescription>
                                                          Cette action est irréversible et supprimera définitivement cette transaction de paie.
                                                      </AlertDialogDescription>
                                                  </AlertDialogHeader>
                                                  <AlertDialogFooter>
                                                      <AlertDialogCancel>Annuler</AlertDialogCancel>
                                                      <AlertDialogAction onClick={() => handleDeleteTransaction(tx.id)}>Supprimer</AlertDialogAction>
                                                  </AlertDialogFooter>
                                              </AlertDialogContent>
                                          </AlertDialog>
                                      </DropdownMenuContent>
                                  </DropdownMenu>
                              </TableCell>
                            )}
                        </TableRow>
                    ))}
                     {!isLoadingPayroll && filteredTransactions.length === 0 && (
                         <TableRow>
                            <TableCell colSpan={6} className="text-center h-24">
                                {filterEmployeeId ? "Aucune transaction pour cet employé." : "Aucune transaction trouvée."}
                            </TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </CardContent>
      </Card>
      
      {editingTransaction && !isReadOnly && (
          <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
              <DialogContent>
                  <form onSubmit={handleUpdateTransaction}>
                    <DialogHeader>
                        <DialogTitle>Modifier la transaction</DialogTitle>
                        <DialogDescription>
                            Mettez à jour les détails du paiement pour {editingTransaction.staffName}.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="edit-date" className="text-right">Date</Label>
                            <Input id="edit-date" type="date" value={editingTransaction.date.substring(0, 10)} onChange={(e) => setEditingTransaction(p => p ? {...p, date: e.target.value} : null)} className="col-span-3" />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="edit-amount" className="text-right">Montant</Label>
                            <Input id="edit-amount" type="number" value={editingTransaction.amount} onChange={(e) => setEditingTransaction(p => p ? {...p, amount: Number(e.target.value)} : null)} className="col-span-3" />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="edit-note" className="text-right">Note</Label>
                            <Input id="edit-note" value={editingTransaction.note || ''} onChange={(e) => setEditingTransaction(p => p ? {...p, note: e.target.value} : null)} className="col-span-3" />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="edit-account" className="text-right">Compte</Label>
                            <Select value={editingTransaction.account} onValueChange={(value: AccountType) => setEditingTransaction(p => p ? {...p, account: value} : null)}>
                                <SelectTrigger className="col-span-3">
                                    <SelectValue placeholder="Sélectionnez un compte" />
                                </SelectTrigger>
                                <SelectContent>
                                    {accountTypes.map(acc => (
                                        <SelectItem key={acc} value={acc}>{acc}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button type="submit">Enregistrer les modifications</Button>
                    </DialogFooter>
                  </form>
              </DialogContent>
          </Dialog>
      )}
    </div>
  );
}
