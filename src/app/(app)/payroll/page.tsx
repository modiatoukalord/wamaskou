
'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { staffData } from "@/lib/data";
import { ArrowLeft, Landmark } from "lucide-react";
import Link from "next/link";

export default function PayrollPage() {
  const totalMonthlyPayroll = staffData.reduce((sum, staff) => sum + (staff.monthlySalary || (staff.hourlyRate * 160)), 0); // Estimate 160 hours/month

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
        <Button>
            <Landmark className="mr-2 h-4 w-4" />
            Lancer la paie
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Masse Salariale Mensuelle (Estimée)</CardTitle>
                <Landmark className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold">{totalMonthlyPayroll.toLocaleString('fr-FR')} Fcfa</div>
                <p className="text-xs text-muted-foreground">Basé sur les salaires mensuels ou une estimation de 160h/mois.</p>
            </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-headline">Détails de la Paie par Employé</CardTitle>
          <CardDescription>Salaires et taux pour la période actuelle.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nom</TableHead>
                <TableHead>Rôle</TableHead>
                <TableHead className="text-right">Taux Horaire</TableHead>
                <TableHead className="text-right">Salaire Mensuel</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {staffData.map((staff) => (
                <TableRow key={staff.id}>
                  <TableCell className="font-medium">{staff.name}</TableCell>
                  <TableCell>{staff.role}</TableCell>
                  <TableCell className="text-right">{staff.hourlyRate.toFixed(2)} Fcfa</TableCell>
                  <TableCell className="text-right font-medium">{staff.monthlySalary ? `${staff.monthlySalary.toLocaleString('fr-FR')} Fcfa` : 'N/A'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
