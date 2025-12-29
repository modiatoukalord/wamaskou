
'use client';

import React, { useState, useMemo } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ArrowLeft, PlusCircle, Calendar as CalendarIcon, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import Link from "next/link";
import { format, addMonths, subMonths, startOfWeek, addDays, isSameDay, isSameMonth, parse, startOfToday, subDays } from "date-fns";
import { fr } from "date-fns/locale";
import { useFirebase, useCollection, useMemoFirebase } from "@/firebase";
import { collection, doc } from "firebase/firestore";
import type { StaffMember, Shift } from "@/lib/types";
import { Dialog, DialogTrigger, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { addDocumentNonBlocking, deleteDocumentNonBlocking, updateDocumentNonBlocking } from "@/firebase/non-blocking-updates";
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { useUserPermissions } from '@/lib/permissions';


export default function SchedulePage() {
    const { firestore } = useFirebase();
    const { userRole, isLoading: isPermissionsLoading } = useUserPermissions();
    const canManageSchedule = useMemo(() => ['Manager', 'Responsable PEC'].includes(userRole || ''), [userRole]);

    const employeesQuery = useMemoFirebase(() => {
        if (!firestore || !canManageSchedule) return null;
        return collection(firestore, 'employees');
    }, [firestore, canManageSchedule]);
    const { data: staffData, isLoading: isLoadingStaff } = useCollection<StaffMember>(employeesQuery);
    
    const schedulesQuery = useMemoFirebase(() => firestore ? collection(firestore, 'schedules') : null, [firestore]);
    const { data: scheduleData, isLoading: isLoadingSchedules } = useCollection<Shift>(schedulesQuery);

    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
    const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
    
    const initialShiftState = {
        employeeId: '',
        date: new Date(),
        startTime: '08:00',
        endTime: '16:00',
    };
    const [newShift, setNewShift] = useState(initialShiftState);
    const [editingShift, setEditingShift] = useState<Shift | null>(null);

    const [currentMonth, setCurrentMonth] = useState(new Date());

    const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
    const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
    const today = () => setCurrentMonth(new Date());

    const weekStarts = useMemo(() => {
        const monthStart = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
        let date = startOfWeek(monthStart, { weekStartsOn: 1 });
        const weeks = [];
        while (date.getMonth() <= currentMonth.getMonth() || weeks.length < 5) {
            weeks.push(date);
            date = addDays(date, 7);
            if (date.getFullYear() > currentMonth.getFullYear()) break;
        }
        return weeks;
    }, [currentMonth]);
    
    const shiftsByDay = useMemo(() => {
        if (!scheduleData) return new Map();
        const map = new Map<string, Shift[]>();
        scheduleData.forEach(shift => {
            const dateKey = format(new Date(shift.date), 'yyyy-MM-dd');
            if (!map.has(dateKey)) {
                map.set(dateKey, []);
            }
            map.get(dateKey)!.push(shift);
        });
        return map;
    }, [scheduleData]);

    const hasTimeConflict = (shiftToTest: Omit<Shift, 'id' | 'staffName'>, existingShifts: Shift[]): Shift | undefined => {
        const newStart = parse(shiftToTest.startTime, 'HH:mm', new Date(shiftToTest.date));
        const newEnd = parse(shiftToTest.endTime, 'HH:mm', new Date(shiftToTest.date));

        return existingShifts.find(existingShift => {
            if (existingShift.employeeId !== shiftToTest.employeeId) return false;

            const existingDate = new Date(existingShift.date);
            const newDate = new Date(shiftToTest.date);

            if (!isSameDay(existingDate, newDate)) return false;
            
            // If we are editing, we should not compare the shift to itself
            if(editingShift && editingShift.id === existingShift.id) return false;

            const existingStart = parse(existingShift.startTime, 'HH:mm', existingDate);
            const existingEnd = parse(existingShift.endTime, 'HH:mm', existingDate);
            
            return (newStart < existingEnd && newEnd > existingStart);
        });
    };

    const handleSaveShift = (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!firestore) return;
        if (!newShift.employeeId || !newShift.date) {
            alert("Veuillez sélectionner un employé et une date.");
            return;
        }

        const employee = staffData?.find(s => s.id === newShift.employeeId);
        if (!employee) return;
        
        const newShiftDateStr = format(newShift.date, 'yyyy-MM-dd');

        const conflictingShift = hasTimeConflict({
            ...newShift,
            date: newShiftDateStr
        }, scheduleData || []);
        
        if (conflictingShift) {
            alert(`Conflit d'horaire détecté. ${employee.name} est déjà planifié de ${conflictingShift.startTime} à ${conflictingShift.endTime} ce jour-là.`);
            return;
        }

        const shiftToAdd = {
            employeeId: newShift.employeeId,
            staffName: employee.name,
            date: newShiftDateStr,
            startTime: newShift.startTime,
            endTime: newShift.endTime,
        };

        addDocumentNonBlocking(collection(firestore, 'schedules'), shiftToAdd);
        setIsAddDialogOpen(false);
        setNewShift(initialShiftState);
    };

    const handleEditClick = (shift: Shift) => {
        if (!canManageSchedule) return;
        setEditingShift(shift);
        setIsEditDialogOpen(true);
    };

    const handleUpdateShift = (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!firestore || !editingShift) return;

        const employee = staffData?.find(s => s.id === editingShift.employeeId);
        if (!employee) return;

        const shiftDateStr = format(new Date(editingShift.date), 'yyyy-MM-dd');
        
        const conflictingShift = hasTimeConflict({ ...editingShift, date: shiftDateStr }, scheduleData || []);

        if (conflictingShift) {
            alert(`Conflit d'horaire détecté. ${employee.name} est déjà planifié de ${conflictingShift.startTime} à ${conflictingShift.endTime} ce jour-là.`);
            return;
        }

        const shiftToUpdate = {
            employeeId: editingShift.employeeId,
            staffName: employee.name,
            date: shiftDateStr,
            startTime: editingShift.startTime,
            endTime: editingShift.endTime,
        };

        updateDocumentNonBlocking(doc(firestore, 'schedules', editingShift.id), shiftToUpdate);
        setIsEditDialogOpen(false);
        setEditingShift(null);
    };

    const handleDeleteShift = () => {
        if (!firestore || !editingShift) return;
        if (confirm("Êtes-vous sûr de vouloir supprimer cet horaire ?")) {
            deleteDocumentNonBlocking(doc(firestore, 'schedules', editingShift.id));
            setIsEditDialogOpen(false);
            setEditingShift(null);
        }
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
                    <h1 className="text-3xl font-headline font-bold tracking-tight">Planning</h1>
                </div>
                {canManageSchedule && (
                    <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                        <DialogTrigger asChild>
                            <Button>
                                <PlusCircle className="mr-2 h-4 w-4" />
                                Ajouter un horaire
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[425px]">
                            <form onSubmit={handleSaveShift}>
                            <DialogHeader>
                                <DialogTitle className="font-headline">Nouvel Horaire</DialogTitle>
                                <DialogDescription>Planifiez un nouveau service pour un employé.</DialogDescription>
                            </DialogHeader>
                            <div className="grid gap-4 py-4">
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="employee" className="text-right">Employé</Label>
                                    <Select value={newShift.employeeId} onValueChange={(val) => setNewShift(p => ({...p, employeeId: val}))}>
                                        <SelectTrigger className="col-span-3">
                                            <SelectValue placeholder="Sélectionnez..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {isLoadingStaff ? <SelectItem value="loading" disabled>Chargement...</SelectItem> :
                                            staffData?.map(staff => <SelectItem key={staff.id} value={staff.id}>{staff.name}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="date" className="text-right">Date</Label>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <Button
                                                variant={"outline"}
                                                className={cn("col-span-3 justify-start text-left font-normal", !newShift.date && "text-muted-foreground")}
                                            >
                                                <CalendarIcon className="mr-2 h-4 w-4" />
                                                {newShift.date ? format(newShift.date, "PPP", { locale: fr }) : <span>Choisir une date</span>}
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0">
                                            <Calendar
                                                mode="single"
                                                selected={newShift.date}
                                                onSelect={(date) => setNewShift(p => ({ ...p, date: date || new Date() }))}
                                                initialFocus
                                                locale={fr}
                                            />
                                        </PopoverContent>
                                    </Popover>
                                </div>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="startTime" className="text-right">Début</Label>
                                    <Input id="startTime" type="time" value={newShift.startTime} onChange={e => setNewShift(p => ({...p, startTime: e.target.value}))} className="col-span-3"/>
                                </div>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="endTime" className="text-right">Fin</Label>
                                    <Input id="endTime" type="time" value={newShift.endTime} onChange={e => setNewShift(p => ({...p, endTime: e.target.value}))} className="col-span-3"/>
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
            
            <Card>
                <CardHeader>
                    <div className="flex justify-between items-center">
                        <div className="flex items-center gap-2">
                             <Button variant="outline" size="icon" onClick={prevMonth}>
                                <ChevronLeft className="h-4 w-4" />
                            </Button>
                            <h2 className="text-xl font-semibold text-center w-48">{format(currentMonth, "MMMM yyyy", { locale: fr })}</h2>
                            <Button variant="outline" size="icon" onClick={nextMonth}>
                                <ChevronRight className="h-4 w-4" />
                            </Button>
                        </div>
                        <Button variant="outline" onClick={today}>Aujourd'hui</Button>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-7 border-t border-l">
                         {Array.from({ length: 7 }).map((_, i) => (
                            <div key={i} className="text-center font-medium p-2 border-r border-b text-muted-foreground text-sm">
                                {format(addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), i), 'eee', { locale: fr })}
                            </div>
                        ))}
                        {weekStarts.flatMap(weekStart =>
                            Array.from({ length: 7 }).map((_, dayIndex) => {
                                const day = addDays(weekStart, dayIndex);
                                const dayKey = format(day, 'yyyy-MM-dd');
                                const dayShifts = shiftsByDay.get(dayKey) || [];

                                return (
                                    <div 
                                        key={dayKey} 
                                        className={cn(
                                            "relative p-2 border-r border-b min-h-[120px] flex flex-col",
                                            !isSameMonth(day, currentMonth) && "bg-muted/50 text-muted-foreground"
                                        )}
                                    >
                                        <time dateTime={dayKey} className={cn("font-semibold", isSameDay(day, new Date()) && "bg-primary text-primary-foreground rounded-full w-6 h-6 flex items-center justify-center")}>
                                            {format(day, 'd')}
                                        </time>
                                        <div className="flex-grow overflow-y-auto mt-1 space-y-1">
                                            {dayShifts.map(shift => (
                                                <div key={shift.id} onClick={() => handleEditClick(shift)} className={cn("bg-primary/10 border-l-2 border-primary text-primary-foreground p-1 rounded text-xs", canManageSchedule && "cursor-pointer hover:bg-primary/20 transition-colors")}>
                                                    <p className="font-semibold text-primary">{shift.staffName}</p>
                                                    <p className="text-primary/80">{shift.startTime} - {shift.endTime}</p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </CardContent>
            </Card>

            {editingShift && canManageSchedule && (
                <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
                     <DialogContent className="sm:max-w-[425px]">
                        <form onSubmit={handleUpdateShift}>
                        <DialogHeader>
                            <DialogTitle className="font-headline">Modifier l'Horaire</DialogTitle>
                            <DialogDescription>Ajustez les détails du service et enregistrez les modifications.</DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                             <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="edit-employee" className="text-right">Employé</Label>
                                <Select 
                                    value={editingShift.employeeId} 
                                    onValueChange={(val) => setEditingShift(p => p ? {...p, employeeId: val} : null)}
                                >
                                    <SelectTrigger className="col-span-3">
                                        <SelectValue placeholder="Sélectionnez..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {isLoadingStaff ? <SelectItem value="loading" disabled>Chargement...</SelectItem> :
                                        staffData?.map(staff => <SelectItem key={staff.id} value={staff.id}>{staff.name}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="edit-date" className="text-right">Date</Label>
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <Button
                                            variant={"outline"}
                                            className={cn("col-span-3 justify-start text-left font-normal", !editingShift.date && "text-muted-foreground")}
                                        >
                                            <CalendarIcon className="mr-2 h-4 w-4" />
                                            {editingShift.date ? format(new Date(editingShift.date), "PPP", { locale: fr }) : <span>Choisir une date</span>}
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0">
                                        <Calendar
                                            mode="single"
                                            selected={new Date(editingShift.date)}
                                            onSelect={(date) => setEditingShift(p => p ? { ...p, date: date ? format(date, 'yyyy-MM-dd') : p.date } : null)}
                                            initialFocus
                                            locale={fr}
                                        />
                                    </PopoverContent>
                                </Popover>
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="edit-startTime" className="text-right">Début</Label>
                                <Input id="edit-startTime" type="time" value={editingShift.startTime} onChange={e => setEditingShift(p => p ? {...p, startTime: e.target.value} : null)} className="col-span-3"/>
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="edit-endTime" className="text-right">Fin</Label>
                                <Input id="edit-endTime" type="time" value={editingShift.endTime} onChange={e => setEditingShift(p => p ? {...p, endTime: e.target.value} : null)} className="col-span-3"/>
                            </div>
                        </div>
                        <DialogFooter className="justify-between">
                            <Button type="button" variant="destructive" onClick={handleDeleteShift}>
                                <Trash2 className="mr-2 h-4 w-4" />
                                Supprimer
                            </Button>
                            <Button type="submit">Mettre à jour</Button>
                        </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            )}
        </div>
    );
}
