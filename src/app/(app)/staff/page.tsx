'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { PlusCircle, ArrowLeft } from "lucide-react";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import React, { useState, useEffect } from 'react';
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { collection, addDoc } from 'firebase/firestore';
import type { StaffMember, Shift } from '@/lib/types';
import { addDocumentNonBlocking } from "@/firebase/non-blocking-updates";

export default function StaffPage() {
    const { firestore } = useFirebase();

    const employeesQuery = useMemoFirebase(() => firestore ? collection(firestore, 'employees') : null, [firestore]);
    const { data: staffData, isLoading: isLoadingStaff } = useCollection<StaffMember>(employeesQuery);
    
    const schedulesQuery = useMemoFirebase(() => firestore ? collection(firestore, 'schedules') : null, [firestore]);
    const { data: scheduleData, isLoading: isLoadingSchedules } = useCollection<Shift>(schedulesQuery);


    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const initialNewStaffState = { name: '', role: '' as StaffMember['role'], email: '', phone: '', hourlyRate: 0, contractHours: 0, monthlySalary: 0 };
    const [newStaff, setNewStaff] = useState(initialNewStaffState);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { id, value } = e.target;
        setNewStaff(prev => ({ ...prev, [id]: id === 'hourlyRate' || id === 'monthlySalary' || id === 'contractHours' ? parseFloat(value) || 0 : value }));
    };

    const handleSelectChange = (value: StaffMember['role']) => {
        setNewStaff(prev => ({ ...prev, role: value }));
    };

    const handleAddEmployee = () => {
        if (!firestore) return;
        if (!newStaff.name || !newStaff.role || !newStaff.email) {
            alert("Veuillez remplir le nom, le rôle et l'email.");
            return;
        }

        addDocumentNonBlocking(collection(firestore, 'employees'), newStaff);

        setNewStaff(initialNewStaffState);
        setIsDialogOpen(false);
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
            <h1 className="text-3xl font-headline font-bold tracking-tight">Gestion du Personnel</h1>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <PlusCircle className="mr-2 h-4 w-4" />
              Ajouter un employé
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle className="font-headline">Ajouter un nouvel employé</DialogTitle>
              <DialogDescription>
                Remplissez les informations ci-dessous pour ajouter un nouvel membre du personnel.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="name" className="text-right">
                  Nom
                </Label>
                <Input id="name" placeholder="ex: Jean Dupont" value={newStaff.name} onChange={handleInputChange} className="col-span-3" />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="role" className="text-right">
                  Rôle
                </Label>
                 <Select value={newStaff.role} onValueChange={handleSelectChange}>
                    <SelectTrigger className="col-span-3">
                        <SelectValue placeholder="Sélectionnez un rôle" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="Baker">Pâtissier</SelectItem>
                        <SelectItem value="Cashier">Caissier</SelectItem>
                        <SelectItem value="Manager">Manager</SelectItem>
                    </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="email" className="text-right">
                  Email
                </Label>
                <Input id="email" type="email" placeholder="ex: email@example.com" value={newStaff.email} onChange={handleInputChange} className="col-span-3" />
              </div>
               <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="phone" className="text-right">
                  Téléphone
                </Label>
                <Input id="phone" type="tel" placeholder="ex: 123-456-7890" value={newStaff.phone} onChange={handleInputChange} className="col-span-3" />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="contractHours" className="text-right">
                  Volume Horaire
                </Label>
                <Input id="contractHours" type="number" placeholder="ex: 160" value={newStaff.contractHours || ''} onChange={handleInputChange} className="col-span-3" />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="hourlyRate" className="text-right">
                  Taux Horaire
                </Label>
                <Input id="hourlyRate" type="number" placeholder="0.00" value={newStaff.hourlyRate || ''} onChange={handleInputChange} className="col-span-3" />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="monthlySalary" className="text-right">
                  Salaire Mensuel
                </Label>
                <Input id="monthlySalary" type="number" placeholder="0.00" value={newStaff.monthlySalary || ''} onChange={handleInputChange} className="col-span-3" />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" onClick={handleAddEmployee}>Enregistrer l'employé</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

        <Card>
          <CardHeader>
            <CardTitle className="font-headline">Liste des employés</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nom</TableHead>
                  <TableHead>Rôle</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead className="text-right">Volume Horaire</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoadingStaff && (
                    <TableRow>
                        <TableCell colSpan={4} className="text-center">Chargement du personnel...</TableCell>
                    </TableRow>
                )}
                {staffData && staffData.map((staff) => (
                  <TableRow key={staff.id}>
                    <TableCell className="font-medium">{staff.name}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{staff.role}</Badge>
                    </TableCell>
                    <TableCell>
                        <div className="text-sm">{staff.email}</div>
                        <div className="text-xs text-muted-foreground">{staff.phone}</div>
                    </TableCell>
                    <TableCell className="text-right">{staff.contractHours ? `${staff.contractHours}h/mois` : 'N/A'}</TableCell>
                  </TableRow>
                ))}
                {!isLoadingStaff && (!staffData || staffData.length === 0) && (
                     <TableRow>
                        <TableCell colSpan={4} className="text-center">Aucun employé trouvé. Commencez par en ajouter un.</TableCell>
                    </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        
      <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="font-headline">Planning à venir</CardTitle>
              <CardDescription>Horaires pour les prochains jours. <Link href="/schedule" className="text-primary underline">Voir le planning complet</Link></CardDescription>
            </div>
            <Button asChild><Link href="/schedule">Gérer le planning</Link></Button>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Employé</TableHead>
                  <TableHead>Horaires</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                 {isLoadingSchedules && (
                    <TableRow>
                        <TableCell colSpan={3} className="text-center">Chargement du planning...</TableCell>
                    </TableRow>
                )}
                {scheduleData && scheduleData.slice(0, 5).map((shift) => (
                  <TableRow key={shift.id}>
                    <TableCell>{new Date(shift.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</TableCell>
                    <TableCell className="font-medium">{shift.staffName}</TableCell>
                    <TableCell>{shift.startTime} - {shift.endTime}</TableCell>
                  </TableRow>
                ))}
                 {!isLoadingSchedules && (!scheduleData || scheduleData.length === 0) && (
                     <TableRow>
                        <TableCell colSpan={3} className="text-center">Aucun planning trouvé.</TableCell>
                    </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
    </div>
  );
}
