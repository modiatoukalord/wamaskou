'use client';

import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { DollarSign, Archive, Users, PieChart, LineChart, Landmark, ClipboardList, Truck, Store, Settings, BarChart3, BookOpen, CalendarDays, Receipt } from "lucide-react";

const navItems = [
  { href: '/pos', label: 'Points de Vente', icon: Store, description: "Analyser la performance de chaque boutique." },
  { href: '/inventory', label: 'Inventaire', icon: Archive, description: "Gérer les ingrédients et les produits finis." },
  { href: '/production', label: 'Production', icon: ClipboardList, description: "Suivre la production journalière et les pertes." },
  { href: '/distribution', label: 'Distribution', icon: Truck, description: "Répartir la production entre les points de vente." },
  { href: '/procurement', label: 'Charges opérationnelles', icon: Receipt, description: "Gérer les charges variables (ingrédients, transport...)." },
  { href: '/staff', label: 'Personnel', icon: Users, description: "Gérer la liste des employés." },
  { href: '/schedule', label: 'Planning', icon: CalendarDays, description: "Planifier les horaires des employés."},
  { href: '/reports', label: 'Rapports', icon: LineChart, description: "Visualiser les données financières." },
  { href: '/cashflow', label: 'Flux de Trésorerie', icon: BarChart3, description: "Analyser les entrées et sorties d'argent." },
  { href: '/payroll', label: 'Paie', icon: Landmark, description: "Gérer la paie et les salaires des employés." },
  { href: '/settings', label: 'Paramètres', icon: Settings, description: "Gérer les produits et les points de vente." },
];

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="text-4xl font-headline font-bold tracking-tight text-stone-800">Gestionnaire de Pâtisserie WAMAS</h1>
        <p className="text-muted-foreground mt-2">Bienvenue ! Sélectionnez une section pour commencer.</p>
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {navItems.map((item) => (
          <Link href={item.href} key={item.href}>
            <Card className="bg-white/80 backdrop-blur-sm hover:bg-white/90 border-stone-300 hover:border-amber-600 transition-all duration-300 transform hover:-translate-y-1 shadow-lg h-full">
              <CardHeader className="flex flex-col items-center text-center">
                <item.icon className="h-10 w-10 text-amber-700 mb-4" />
                <CardTitle className="font-headline text-xl text-stone-800">{item.label}</CardTitle>
                <CardDescription className="mt-2 text-center text-stone-600">{item.description}</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
