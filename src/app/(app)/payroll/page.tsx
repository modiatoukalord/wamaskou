'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, Landmark, Send, DollarSign, X } from "lucide-react";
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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { StaffMember, PayrollTransaction } from "@/lib/types";
import { useState, useMemo, useEffect } from "react";
import { format } from "date-fns";
import { useFirebase, useCollection, useMemoFirebase } from "@/firebase";
import { collection, addDoc } from "firebase/firestore";
import { addDocumentNonBlocking } from "@/firebase/non-blocking-updates";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";


export default function PayrollPage() {
  const { firestore } = useFirebase();

  const employeesQuery = useMemoFirebase(() => firestore ? collection(firestore, 'employees') : null, [firestore]);
  const { data: staffData, isLoading: isLoadingStaff } = useCollection<StaffMember>(employeesQuery);

  const payrollQuery = useMemoFirebase(() => firestore ? collection(firestore, 'payrollTransactions') : null, [firestore]);
  const { data: payrollTransactions, isLoading: isLoadingPayroll } = useCollection<PayrollTransaction>(payrollQuery);


  const totalMonthlyPayroll = staffData?.reduce((sum, staff) => sum + (staff.monthlySalary || ((staff.contractHours || 0) * staff.hourlyRate)), 0) || 0; 
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<number | string>('');
  const [filterEmployeeId, setFilterEmployeeId] = useState<string | null>(null);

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
    setPaymentAmount(staff.monthlySalary || ((staff.contractHours || 0) * staff.hourlyRate));
  };
  
  const handleConfirmPayment = () => {
    if (!firestore || !selectedStaff) return;
    
    const amount = Number(paymentAmount);
    if(isNaN(amount) || amount <= 0) {
      alert("Veuillez entrer un montant de paiement valide.");
      return;
    }

    const transaction: Omit<PayrollTransaction, 'id'> = {
      staffId: selectedStaff.id,
      staffName: selectedStaff.name,
      date: new Date().toISOString(),
      amount: amount,
      // note: // we can add a note field if needed
    };

    addDocumentNonBlocking(collection(firestore, 'payrollTransactions'), transaction);
    
    setSelectedStaff(null);
    setPaymentAmount('');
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
        <Button disabled>
            <Landmark className="mr-2 h-4 w-4" />
            Lancer la paie groupée
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Masse Salariale Mensuelle (Estimée)</CardTitle>
                <Landmark className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold">{totalMonthlyPayroll.toLocaleString('fr-FR')} Fcfa</div>
                <p className="text-xs text-muted-foreground">Basé sur les salaires mensuels ou le volume horaire.</p>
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

      <Card>
        <CardHeader>
          <CardTitle className="font-headline">Détails de la Paie par Employé</CardTitle>
          <CardDescription>Salaires et taux pour la période actuelle.</CardDescription>
        </CardHeader>
        <CardContent>
           <Dialog>
                <Table>
                    <TableHeader>
                    <TableRow>
                        <TableHead>Nom</TableHead>
                        <TableHead>Rôle</TableHead>
                        <TableHead className="text-right">Volume Horaire</TableHead>
                        <TableHead className="text-right">Salaire Mensuel</TableHead>
                        <TableHead className="text-center">Actions</TableHead>
                    </TableRow>
                    </TableHeader>
                    <TableBody>
                    {isLoadingStaff ? (
                      <TableRow><TableCell colSpan={5} className="text-center">Chargement...</TableCell></TableRow>
                    ) : (staffData || []).map((staff) => (
                        <TableRow key={staff.id}>
                        <TableCell className="font-medium">{staff.name}</TableCell>
                        <TableCell>{staff.role}</TableCell>
                        <TableCell className="text-right">{staff.contractHours ? `${staff.contractHours}h/mois` : 'N/A'}</TableCell>
                        <TableCell className="text-right font-medium">{staff.monthlySalary ? `${staff.monthlySalary.toLocaleString('fr-FR')} Fcfa` : 'N/A'}</TableCell>
                        <TableCell className="text-center">
                             <DialogTrigger asChild>
                                <Button variant="outline" size="sm" onClick={() => handlePayClick(staff)}>
                                    <Send className="mr-2 h-3 w-3" />
                                    Payer
                                </Button>
                            </DialogTrigger>
                        </TableCell>
                        </TableRow>
                    ))}
                    </TableBody>
                </Table>
                 {selectedStaff && (
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle className="font-headline">Payer {selectedStaff.name}</DialogTitle>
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
                                <Input id="date" type="date" defaultValue={new Date().toISOString().substring(0, 10)} className="col-span-3" />
                            </div>
                             <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="note" className="text-right">Note</Label>
                                <Input id="note" placeholder="ex: Prime de fin d'année" className="col-span-3" />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="submit" onClick={handleConfirmPayment}>Confirmer le paiement</Button>
                        </DialogFooter>
                    </DialogContent>
                 )}
           </Dialog>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
            <div className="flex justify-between items-center">
                <div>
                    <CardTitle className="font-headline">Historique des Transactions de Paie</CardTitle>
                    <CardDescription>Liste des derniers paiements effectués.</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                    <Select value={filterEmployeeId || 'all'} onValueChange={(value) => setFilterEmployeeId(value === 'all' ? null : value)}>
                        <SelectTrigger className="w-[250px]">
                            <SelectValue placeholder="Filtrer par employé" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Tous les employés</SelectItem>
                            {staffData?.map(staff => (
                                <SelectItem key={staff.id} value={staff.id}>{staff.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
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
                        <TableHead>Note</TableHead>
                        <TableHead className="text-right">Montant</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {isLoadingPayroll ? (
                      <TableRow><TableCell colSpan={4} className="text-center">Chargement...</TableCell></TableRow>
                    ) : (filteredTransactions || []).map((tx) => (
                        <TableRow key={tx.id}>
                            <TableCell>{format(new Date(tx.date), 'dd/MM/yyyy')}</TableCell>
                            <TableCell className="font-medium">{tx.staffName}</TableCell>
                            <TableCell className="text-muted-foreground">{tx.note}</TableCell>
                            <TableCell className="text-right">{tx.amount.toLocaleString('fr-FR')} Fcfa</TableCell>
                        </TableRow>
                    ))}
                     {!isLoadingPayroll && filteredTransactions.length === 0 && (
                         <TableRow>
                            <TableCell colSpan={4} className="text-center h-24">
                                {filterEmployeeId ? "Aucune transaction pour cet employé." : "Aucune transaction trouvée."}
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
