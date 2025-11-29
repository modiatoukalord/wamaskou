'use client';

import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { DollarSign, Archive, Users, PieChart, LineChart } from "lucide-react";

const navItems = [
  { href: '/sales', label: 'Ventes & Commandes', icon: DollarSign, description: "Suivre les revenus et gérer les commandes." },
  { href: '/inventory', label: 'Inventaire', icon: Archive, description: "Gérer les ingrédients et les produits finis." },
  { href: '/staff', label: 'Personnel', icon: Users, description: "Planifier les horaires et gérer la paie." },
  { href: '/expenses', label: 'Dépenses', icon: PieChart, description: "Enregistrer et suivre les dépenses de l'entreprise." },
  { href: '/reports', label: 'Rapports', icon: LineChart, description: "Visualiser les données financières." },
];

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="text-4xl font-headline font-bold tracking-tight">Gestionnaire de Pâtisserie WAMAS</h1>
        <p className="text-muted-foreground mt-2">Bienvenue ! Sélectionnez une section pour commencer.</p>
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {navItems.map((item) => (
          <Link href={item.href} key={item.href}>
            <Card className="hover:bg-card/20 hover:border-primary/50 transition-all duration-300 transform hover:-translate-y-1 shadow-glow-cyan h-full">
              <CardHeader className="flex flex-col items-center text-center">
                <item.icon className="h-10 w-10 text-primary mb-4" />
                <CardTitle className="font-headline text-xl">{item.label}</CardTitle>
                <CardDescription className="mt-2 text-center">{item.description}</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
