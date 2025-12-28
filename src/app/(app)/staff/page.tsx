
'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { PlusCircle, ArrowLeft, MoreHorizontal, Edit, Trash2, Eye, EyeOff, ChevronsUpDown, Check } from "lucide-react";
import Link from "next/link";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from "@/components/ui/sheet"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import React, { useState, useEffect, useMemo, useTransition } from 'react';
import { useFirebase, useCollection, useMemoFirebase, useUser } from '@/firebase';
import { collection, addDoc, doc, setDoc, getDocs } from 'firebase/firestore';
import type { StaffMember, Shift } from '@/lib/types';
import { updateDocumentNonBlocking } from "@/firebase/non-blocking-updates";
import { useToast } from "@/hooks/use-toast";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { useDeleteUserAccount } from "@/firebase/functions";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { useUserPermissions } from "@/lib/permissions";

export default function StaffPage() {
    const { auth, firestore } = useFirebase();
    const { user } = useUser();
    const { toast } = useToast();
    const [isPending, startTransition] = useTransition();
    const deleteUserFunction = useDeleteUserAccount();
    const { userRole, isLoading: isPermissionsLoading } = useUserPermissions();

    const isManager = userRole === 'Manager';

    const employeesQuery = useMemoFirebase(() => {
        if (!firestore || !isManager) return null; // Only fetch all employees if user is a Manager
        return collection(firestore, 'employees');
    }, [firestore, isManager]);
    const { data: staffData, isLoading: isLoadingStaff } = useCollection<StaffMember>(employeesQuery);
    
    const schedulesQuery = useMemoFirebase(() => firestore ? collection(firestore, 'schedules') : null, [firestore]);
    const { data: scheduleData, isLoading: isLoadingSchedules } = useCollection<Shift>(schedulesQuery);


    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const initialNewStaffState = { name: '', poste: '', email: '', phone: '', contractHours: 0, monthlySalary: 0, role: 'none' as StaffMember['role'] | 'none', password: '' };
    const [newStaff, setNewStaff] = useState(initialNewStaffState);
    const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
    const [filterEmployeeId, setFilterEmployeeId] = useState<string | null>(null);
    const [showPassword, setShowPassword] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [isComboBoxOpen, setIsComboBoxOpen] = useState(false);
    
    // Pagination state
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 7;

    const upcomingShifts = useMemo(() => {
        if (!scheduleData) return [];
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const filtered = scheduleData.filter(shift => {
            const shiftDate = new Date(shift.date);
            const matchesEmployee = !filterEmployeeId || shift.staffId === filterEmployeeId;
            return shiftDate >= today && matchesEmployee;
        });

        return filtered.sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime()).slice(0, 5);

    }, [scheduleData, filterEmployeeId]);


    // Filter and paginate staff data
    const { currentStaff, totalPages } = useMemo(() => {
        if (!staffData || !isManager) return { currentStaff: [], totalPages: 0 };
        
        const filteredStaff = staffData.filter(staff => 
            staff.name.toLowerCase().includes(searchTerm.toLowerCase())
        );

        const totalPages = Math.ceil(filteredStaff.length / itemsPerPage);
        const indexOfLastItem = currentPage * itemsPerPage;
        const indexOfFirstItem = indexOfLastItem - itemsPerPage;
        const currentStaff = filteredStaff.slice(indexOfFirstItem, indexOfLastItem);
        
        return { currentStaff, totalPages };
    }, [staffData, isManager, currentPage, itemsPerPage, searchTerm]);

     useEffect(() => {
        // Reset to page 1 when search term changes
        setCurrentPage(1);
    }, [searchTerm]);

    const handleNextPage = () => {
        if (currentPage < totalPages) {
            setCurrentPage(currentPage + 1);
        }
    };

    const handlePrevPage = () => {
        if (currentPage > 1) {
            setCurrentPage(currentPage - 1);
        }
    };

    useEffect(() => {
        if (staffData && currentPage > totalPages && totalPages > 0) {
            setCurrentPage(totalPages);
        }
    }, [staffData, currentPage, totalPages]);


    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { id, value } = e.target;
        const stateToUpdate = editingStaff ? setEditingStaff : setNewStaff;
        // @ts-ignore
        stateToUpdate(prev => ({ ...prev, [id]: id === 'hourlyRate' || id === 'monthlySalary' || id === 'contractHours' ? parseFloat(value) || 0 : value }));
    };

    const handleSelectChange = (field: 'poste' | 'role', value: string) => {
        const stateToUpdate = editingStaff ? setEditingStaff : setNewStaff;
        // @ts-ignore
        stateToUpdate(prev => ({ ...prev, [field]: value === 'none' ? undefined : value }));
    };

    const handleSaveEmployee = async () => {
        if (!firestore) return;
        
        if (editingStaff) { // Logic for updating an existing employee
            const { name, poste, email, phone, contractHours, monthlySalary, role } = editingStaff;
            if (!name || !poste) {
                toast({ variant: 'destructive', title: "Erreur", description: "Veuillez remplir le nom et le poste." });
                return;
            }
            
            const dataToSave = { 
                name, 
                poste, 
                email: email || null,
                phone: phone || null, 
                contractHours: contractHours && !isNaN(contractHours as number) ? Number(contractHours) : null, 
                monthlySalary: monthlySalary && !isNaN(monthlySalary as number) ? Number(monthlySalary) : null, 
                role: role || null 
            };

            updateDocumentNonBlocking(doc(firestore, 'employees', editingStaff.id), dataToSave);
            toast({ title: "Succès", description: "Employé mis à jour." });
        } else { // Logic for creating a new employee
            const { name, poste, email, role, password } = newStaff;
            if (!name || !poste) {
                toast({ variant: 'destructive', title: "Erreur", description: "Le nom et le poste sont requis." });
                return;
            }

            // If a role is selected, email and password are required
            if (role && role !== 'none' && (!email || !password)) {
                 toast({ variant: 'destructive', title: "Erreur", description: "L'email et le mot de passe sont requis pour créer un compte utilisateur avec accès." });
                return;
            }

            try {
                let userId: string | null = null;
                let userRole: StaffMember['role'] | null = role === 'none' ? null : role;

                 // Create auth user only if a role is assigned
                if (auth && email && password && role && role !== 'none') {
                    // Check if any employees exist. If not, this is the first user (Manager).
                    const employeesSnapshot = await getDocs(collection(firestore, 'employees'));
                    const isFirstUser = employeesSnapshot.empty;
                    if (isFirstUser) {
                        userRole = 'Manager';
                    }
          
                    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
                    userId = userCredential.user.uid;
                }
                
                const employeeData = {
                    name: name,
                    email: email || null,
                    poste: poste,
                    phone: newStaff.phone || null,
                    contractHours: newStaff.contractHours || null,
                    monthlySalary: newStaff.monthlySalary || null,
                    role: userRole,
                };
                
                // If we created an auth user, use their UID as the doc ID. Otherwise, create a new doc.
                if (userId) {
                    await setDoc(doc(firestore, 'employees', userId), employeeData);
                } else {
                    await addDoc(collection(firestore, 'employees'), employeeData);
                }
                
                toast({ title: "Succès", description: `L'employé ${name} a été créé.` });

            } catch (e) {
                 const error = e as FirebaseError;
                 toast({ variant: 'destructive', title: "Erreur de création", description: error.message || "Une erreur s'est produite." });
            }
        }

        setNewStaff(initialNewStaffState);
        setEditingStaff(null);
        setIsSheetOpen(false);
    };

    const handleEditClick = (staff: StaffMember) => {
        setEditingStaff(staff);
        setIsSheetOpen(true);
    };

    const handleDeleteClick = (staffId: string, staffName: string) => {
      if (!isManager) {
          toast({ variant: "destructive", title: "Accès refusé", description: "Seul un manager peut supprimer un employé." });
          return;
      }
      if (confirm(`Êtes-vous sûr de vouloir supprimer l'employé ${staffName} ? Cette action est irréversible.`)) {
          startTransition(async () => {
              try {
                  const result = await deleteUserFunction({ userId: staffId });
                  if (result.data.success) {
                      toast({
                          title: "Employé supprimé",
                          description: result.data.message || `${staffName} a été retiré du système.`,
                      });
                  } else {
                       toast({
                          variant: "destructive",
                          title: "Erreur de suppression",
                          description: result.data.message || "Une erreur inconnue est survenue.",
                      });
                  }
              } catch (error: any) {
                   toast({
                      variant: "destructive",
                      title: "Erreur de suppression",
                      description: error.message || "Une erreur est survenue lors de l'appel de la fonction.",
                  });
              }
          });
      }
  };
    
    const openNewDialog = () => {
        setEditingStaff(null);
        setNewStaff(initialNewStaffState);
        setIsSheetOpen(true);
    };
    
    const currentStaffData = editingStaff || newStaff;
    const showAuthFields = !editingStaff && currentStaffData.role !== 'none';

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
        {isManager && (
            <Sheet open={isSheetOpen} onOpenChange={(open) => {
                setIsSheetOpen(open);
                if (!open) {
                    setEditingStaff(null);
                    setNewStaff(initialNewStaffState);
                }
            }}>
            <SheetTrigger asChild>
                <Button onClick={openNewDialog}>
                <PlusCircle className="mr-2 h-4 w-4" />
                Ajouter un employé
                </Button>
            </SheetTrigger>
            <SheetContent className="sm:max-w-[480px] flex flex-col">
                <SheetHeader>
                <SheetTitle className="font-headline">{editingStaff ? "Modifier" : "Ajouter"} un employé</SheetTitle>
                <SheetDescription>
                    {editingStaff ? "Modifiez les informations ci-dessous." : "Pour donner un accès à l'application, choisissez un rôle. Sinon, laissez sur 'Aucun accès'."}
                </SheetDescription>
                </SheetHeader>
                <ScrollArea className="flex-grow">
                  <div className="grid gap-4 py-4 pr-6">
                      <div className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor="name" className="text-right">Nom</Label>
                          <Input id="name" placeholder="ex: Cédrick Makwala" value={currentStaffData.name} onChange={handleInputChange} className="col-span-3" />
                      </div>
                      <div className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor="role" className="text-right">Rôle d'accès</Label>
                          <Select value={currentStaffData.role || 'none'} onValueChange={(value) => handleSelectChange('role', value)} disabled={!!editingStaff && !!currentStaffData.email}>
                              <SelectTrigger className="col-span-3">
                                  <SelectValue placeholder="Sélectionnez un rôle" />
                              </SelectTrigger>
                              <SelectContent>
                                  <SelectItem value="none">Aucun accès</SelectItem>
                                  <SelectItem value="Pointeur">Pointeur</SelectItem>
                                  <SelectItem value="Manager">Manager</SelectItem>
                                  <SelectItem value="RAF">RAF</SelectItem>
                                  <SelectItem value="Responsable PEC">Responsable PEC</SelectItem>
                              </SelectContent>
                          </Select>
                      </div>

                      {showAuthFields && (
                        <>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="email" className="text-right">Email</Label>
                                <Input id="email" type="email" placeholder="ex: cedrick.makwala@example.com" value={newStaff.email} onChange={handleInputChange} className="col-span-3" />
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="password" className="text-right">Mot de passe</Label>
                                <div className="col-span-3 relative">
                                    <Input 
                                        id="password" 
                                        type={showPassword ? 'text' : 'password'} 
                                        placeholder="Mot de passe temporaire" 
                                        value={newStaff.password} 
                                        onChange={handleInputChange} 
                                    />
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="absolute inset-y-0 right-0 h-full px-3"
                                        onClick={() => setShowPassword(!showPassword)}
                                    >
                                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </Button>
                                </div>
                            </div>
                        </>
                      )}
                       {editingStaff && (
                         <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="email" className="text-right">Email</Label>
                            <Input id="email" type="email" value={editingStaff.email || ''} className="col-span-3" disabled />
                        </div>
                       )}
                      <div className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor="poste" className="text-right">Poste</Label>
                          <Select value={currentStaffData.poste || ''} onValueChange={(value) => handleSelectChange('poste', value)}>
                              <SelectTrigger className="col-span-3">
                                  <SelectValue placeholder="Sélectionnez un poste" />
                              </SelectTrigger>
                              <SelectContent>
                                  <SelectItem value="Tabliste">Tabliste</SelectItem>
                                  <SelectItem value="Fournier">Fournier</SelectItem>
                                  <SelectItem value="vendeur">Vendeur</SelectItem>
                                  <SelectItem value="pointeur">Pointeur</SelectItem>
                                  <SelectItem value="livreur">Livreur</SelectItem>
                                  <SelectItem value="Superviseur">Superviseur</SelectItem>
                                  <SelectItem value="RAF">RAF</SelectItem>
                                  <SelectItem value="Technicien GE">Technicien GE</SelectItem>
                                  <SelectItem value="Technicien Four">Technicien Four</SelectItem>
                              </SelectContent>
                          </Select>
                      </div>
                      <div className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor="phone" className="text-right">Téléphone</Label>
                          <Input id="phone" type="tel" placeholder="ex: +243 81 234 5678" value={currentStaffData.phone || ''} onChange={handleInputChange} className="col-span-3" />
                      </div>
                      <div className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor="contractHours" className="text-right">Heures/mois</Label>
                          <Input id="contractHours" type="number" placeholder="ex: 160" value={currentStaffData.contractHours || ''} onChange={handleInputChange} className="col-span-3" />
                      </div>
                      <div className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor="monthlySalary" className="text-right">Salaire Mensuel</Label>
                          <Input id="monthlySalary" type="number" placeholder="0.00" value={currentStaffData.monthlySalary || ''} onChange={handleInputChange} className="col-span-3" />
                      </div>
                  </div>
                </ScrollArea>
                <SheetFooter>
                <Button type="button" onClick={handleSaveEmployee}>{editingStaff ? "Enregistrer les modifications" : "Créer l'employé"}</Button>
                </SheetFooter>
            </SheetContent>
            </Sheet>
        )}
      </div>

        <Card>
          <CardHeader>
             <div className="flex items-center justify-between">
                <CardTitle className="font-headline">Liste des employés</CardTitle>
                <div className="w-full max-w-sm">
                    <Input 
                        placeholder="Rechercher un employé..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        disabled={!isManager}
                    />
                </div>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nom</TableHead>
                  <TableHead>Poste</TableHead>
                  <TableHead>Rôle d'accès</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead className="text-right">Salaire Mensuel</TableHead>
                  {isManager && <TableHead className="w-[80px] text-center">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {(isLoadingStaff || isPermissionsLoading) && (
                    <TableRow>
                        <TableCell colSpan={6} className="text-center">Chargement du personnel...</TableCell>
                    </TableRow>
                )}
                {!isManager && !isPermissionsLoading && (
                     <TableRow>
                        <TableCell colSpan={6} className="text-center h-24 text-muted-foreground">Vous n'avez pas la permission de voir la liste des employés.</TableCell>
                    </TableRow>
                )}
                {isManager && currentStaff && currentStaff.map((staff) => (
                  <TableRow key={staff.id}>
                    <TableCell className="font-medium">{staff.name}</TableCell>
                    <TableCell>
                      {staff.poste}
                    </TableCell>
                    <TableCell>
                      <Badge variant={staff.role ? "secondary" : "outline"}>{staff.role || "Aucun"}</Badge>
                    </TableCell>
                    <TableCell>
                        <div className="text-sm">{staff.email}</div>
                        <div className="text-xs text-muted-foreground">{staff.phone}</div>
                    </TableCell>
                    <TableCell className="text-right">{staff.monthlySalary ? `${staff.monthlySalary.toLocaleString('fr-FR')} Fcfa` : 'N/A'}</TableCell>
                    {isManager && (
                        <TableCell className="text-center">
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" disabled={isPending || staff.id === user?.uid}>
                                        <MoreHorizontal />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent>
                                    <DropdownMenuItem onClick={() => handleEditClick(staff)}><Edit className="mr-2 h-4 w-4" /> Modifier</DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => handleDeleteClick(staff.id, staff.name)} className="text-destructive">
                                        <Trash2 className="mr-2 h-4 w-4" /> Supprimer
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </TableCell>
                    )}
                  </TableRow>
                ))}
                {isManager && !isLoadingStaff && (!currentStaff || currentStaff.length === 0) && (
                     <TableRow>
                        <TableCell colSpan={6} className="text-center h-24">
                           {searchTerm ? `Aucun employé trouvé pour "${searchTerm}".` : "Aucun employé trouvé. Commencez par en ajouter un."}
                        </TableCell>
                    </TableRow>
                )}
              </TableBody>
            </Table>
             {isManager && (
                <div className="flex items-center justify-end space-x-2 py-4">
                    <span className="text-sm text-muted-foreground">
                        Page {totalPages > 0 ? currentPage : 0} sur {totalPages}
                    </span>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={handlePrevPage}
                        disabled={currentPage === 1}
                    >
                        Précédent
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={handleNextPage}
                        disabled={currentPage === totalPages}
                    >
                        Suivant
                    </Button>
                </div>
            )}
          </CardContent>
        </Card>
        
      <Card>
          <CardHeader className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <CardTitle className="font-headline">Planning à venir</CardTitle>
              <CardDescription>Horaires pour les prochains jours. <Link href="/schedule" className="text-primary underline">Voir le planning complet</Link></CardDescription>
            </div>
            <div className="flex w-full md:w-auto items-center gap-2">
                 <Popover open={isComboBoxOpen} onOpenChange={setIsComboBoxOpen}>
                    <PopoverTrigger asChild>
                        <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={isComboBoxOpen}
                        className="w-full md:w-[200px] justify-between"
                        disabled={!isManager}
                        >
                        {filterEmployeeId
                            ? staffData?.find((staff) => staff.id === filterEmployeeId)?.name
                            : "Filtrer par employé..."}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[200px] p-0">
                        <Command>
                        <CommandInput placeholder="Rechercher..." />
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
                <Button asChild><Link href="/schedule">Gérer le planning</Link></Button>
            </div>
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
                {upcomingShifts && upcomingShifts.map((shift) => (
                  <TableRow key={shift.id}>
                    <TableCell>{new Date(shift.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</TableCell>
                    <TableCell className="font-medium">{shift.staffName}</TableCell>
                    <TableCell>{shift.startTime} - {shift.endTime}</TableCell>
                  </TableRow>
                ))}
                 {!isLoadingSchedules && (!upcomingShifts || upcomingShifts.length === 0) && (
                     <TableRow>
                        <TableCell colSpan={3} className="text-center">
                            {filterEmployeeId ? "Aucun planning à venir pour cet employé." : "Aucun planning trouvé."}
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
