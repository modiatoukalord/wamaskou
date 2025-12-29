
'use client';

import React, { useState, useMemo } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useFirebase } from '@/firebase';
import { useToast } from "@/hooks/use-toast";
import { useRouter } from 'next/navigation';
import type { StaffMember } from '@/lib/types';
import { useCreateUser } from '@/firebase/functions';

export default function NewStaffPage() {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const router = useRouter();
    const createUserFn = useCreateUser();

    const initialNewStaffState = { name: '', poste: '', email: '', phone: '', contractHours: 0, monthlySalary: 0, role: 'none' as StaffMember['role'] | 'none', password: '' };
    const [newStaff, setNewStaff] = useState(initialNewStaffState);
    const [showPassword, setShowPassword] = useState(false);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { id, value } = e.target;
        setNewStaff(prev => ({ ...prev, [id]: id === 'contractHours' || id === 'monthlySalary' ? parseFloat(value) || 0 : value }));
    };

    const handleSelectChange = (field: 'poste' | 'role', value: string) => {
        setNewStaff(prev => ({ ...prev, [field]: value === 'none' ? undefined : value }));
    };

    const handleSaveEmployee = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!firestore) return;
        
        const { name, poste, email, role, password } = newStaff;
        if (!name || !poste) {
            toast({ variant: 'destructive', title: "Erreur", description: "Le nom et le poste sont requis." });
            return;
        }

        if (role && role !== 'none' && (!email || !password)) {
            toast({ variant: 'destructive', title: "Erreur", description: "L'email et le mot de passe sont requis pour créer un compte utilisateur avec accès." });
            return;
        }

        try {
            const result = await createUserFn({
                name,
                email: email || undefined,
                password: password || undefined,
                poste,
                phone: newStaff.phone || undefined,
                contractHours: newStaff.contractHours || undefined,
                monthlySalary: newStaff.monthlySalary || undefined,
                role: role === 'none' ? undefined : role,
            });

            if (result.data.success) {
                toast({ title: "Succès", description: `L'employé ${name} a été créé.` });
                router.push('/staff');
            } else {
                 toast({ variant: 'destructive', title: "Erreur de création", description: result.data.message || 'Une erreur inconnue est survenue.' });
            }
        } catch (error: any) {
            toast({ variant: 'destructive', title: "Erreur de création", description: error.message || "Une erreur s'est produite." });
        }
    };

    const showAuthFields = useMemo(() => newStaff.role !== 'none', [newStaff.role]);

    return (
        <form onSubmit={handleSaveEmployee}>
            <div className="space-y-6">
                <div className="flex items-center gap-4">
                    <Button asChild variant="outline" size="icon">
                        <Link href="/staff">
                            <ArrowLeft className="h-4 w-4" />
                            <span className="sr-only">Retour</span>
                        </Link>
                    </Button>
                    <h1 className="text-3xl font-headline font-bold tracking-tight">Ajouter un Nouvel Employé</h1>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>Informations de l'employé</CardTitle>
                        <CardDescription>Pour donner un accès à l'application, choisissez un rôle. Sinon, laissez sur 'Aucun accès'.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <Label htmlFor="name">Nom</Label>
                                <Input id="name" placeholder="ex: Cédrick Makwala" value={newStaff.name} onChange={handleInputChange} required />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="poste">Poste</Label>
                                <Select value={newStaff.poste || ''} onValueChange={(value) => handleSelectChange('poste', value)} required>
                                    <SelectTrigger>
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
                             <div className="space-y-2">
                                <Label htmlFor="role">Rôle d'accès</Label>
                                <Select value={newStaff.role || 'none'} onValueChange={(value) => handleSelectChange('role', value)}>
                                    <SelectTrigger>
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
                                    <div className="space-y-2">
                                        <Label htmlFor="email">Email</Label>
                                        <Input id="email" type="email" placeholder="ex: cedrick.makwala@example.com" value={newStaff.email} onChange={handleInputChange} required={showAuthFields}/>
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="password">Mot de passe</Label>
                                        <div className="relative">
                                            <Input
                                                id="password"
                                                type={showPassword ? 'text' : 'password'}
                                                placeholder="Mot de passe temporaire"
                                                value={newStaff.password}
                                                onChange={handleInputChange}
                                                required={showAuthFields}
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
                            <div className="space-y-2">
                                <Label htmlFor="phone">Téléphone</Label>
                                <Input id="phone" type="tel" placeholder="ex: +243 81 234 5678" value={newStaff.phone || ''} onChange={handleInputChange} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="contractHours">Heures/mois</Label>
                                <Input id="contractHours" type="number" placeholder="ex: 160" value={newStaff.contractHours || ''} onChange={handleInputChange} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="monthlySalary">Salaire Mensuel (Fcfa)</Label>
                                <Input id="monthlySalary" type="number" placeholder="0.00" value={newStaff.monthlySalary || ''} onChange={handleInputChange} />
                            </div>
                        </div>
                    </CardContent>
                </Card>
                <div className="flex justify-end">
                    <Button type="submit">Créer l'employé</Button>
                </div>
            </div>
        </form>
    );
}
