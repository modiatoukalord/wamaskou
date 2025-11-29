'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { salesData, expensesData } from '@/lib/data';
import { format, getWeek, getYear, getMonth, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';


type Period = 'day' | 'week' | 'month' | 'year';

const processData = (period: Period) => {
    const financials: Record<string, { name: string; revenus: number; depenses: number }> = {};

    const getPeriodKey = (date: Date): string => {
        switch (period) {
            case 'day':
                return format(date, 'yyyy-MM-dd');
            case 'week':
                return `${getYear(date)}-W${getWeek(date)}`;
            case 'month':
                return format(date, 'MMM yyyy', { locale: fr });
            case 'year':
                return getYear(date).toString();
            default:
                return format(date, 'MMM yyyy', { locale: fr });
        }
    };
    
    const getLabel = (key: string): string => {
         switch (period) {
            case 'day':
                return format(parseISO(key), 'd MMM', { locale: fr });
            case 'week':
                const [year, weekNum] = key.split('-W');
                return `Sem. ${weekNum}`;
            case 'month':
                 return key.charAt(0).toUpperCase() + key.slice(1);
            case 'year':
                return key;
            default:
                return key;
        }
    }

    salesData.forEach(sale => {
        if (sale.status === 'Paid') {
            const date = new Date(sale.date);
            const key = getPeriodKey(date);
            if (!financials[key]) {
                financials[key] = { name: getLabel(key), revenus: 0, depenses: 0 };
            }
            financials[key].revenus += sale.total;
        }
    });

    expensesData.forEach(expense => {
        const date = new Date(expense.date);
        const key = getPeriodKey(date);
        if (!financials[key]) {
            financials[key] = { name: getLabel(key), revenus: 0, depenses: 0 };
        }
        financials[key].depenses += expense.amount;
    });

    const sortedData = Object.values(financials).sort((a, b) => {
        // Simple string sort for keys; can be improved with actual date objects if needed
        return a.name.localeCompare(b.name);
    });

    return sortedData;
};


export default function ReportsPage() {
    const [period, setPeriod] = useState<Period>('month');
    const chartData = processData(period);

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Button asChild variant="outline" size="icon" className="bg-white/80">
                        <Link href="/">
                            <ArrowLeft className="h-4 w-4" />
                            <span className="sr-only">Retour</span>
                        </Link>
                    </Button>
                    <h1 className="text-3xl font-headline font-bold tracking-tight text-stone-800">Rapports Financiers</h1>
                </div>
            </div>

            <Card className="col-span-1 lg:col-span-2 bg-white/80 backdrop-blur-sm">
                <CardHeader>
                    <div className="flex flex-col sm:flex-row justify-between sm:items-center">
                        <div>
                            <CardTitle className="font-headline text-stone-800">Aperçu Financier</CardTitle>
                            <CardDescription className="text-stone-600">Revenus vs Dépenses.</CardDescription>
                        </div>
                         <Tabs defaultValue="month" onValueChange={(value) => setPeriod(value as Period)} className="mt-4 sm:mt-0">
                            <TabsList>
                                <TabsTrigger value="day">Jour</TabsTrigger>
                                <TabsTrigger value="week">Semaine</TabsTrigger>
                                <TabsTrigger value="month">Mois</TabsTrigger>
                                <TabsTrigger value="year">Année</TabsTrigger>
                            </TabsList>
                        </Tabs>
                    </div>
                </CardHeader>
                <CardContent>
                    <ResponsiveContainer width="100%" height={400}>
                        <BarChart data={chartData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                            <XAxis dataKey="name" stroke="hsl(var(--foreground))" fontSize={12} />
                            <YAxis stroke="hsl(var(--foreground))" fontSize={12} tickFormatter={(value) => `${value} Fcfa`}/>
                            <Tooltip
                                contentStyle={{
                                    backgroundColor: 'hsl(var(--card))',
                                    borderColor: 'hsl(var(--border))',
                                }}
                                 formatter={(value: number) => `${value.toFixed(2)} Fcfa`}
                            />
                            <Legend wrapperStyle={{fontSize: "14px"}}/>
                            <Bar dataKey="revenus" fill="hsl(var(--primary))" name="Revenus" radius={[4, 4, 0, 0]} />
                            <Bar dataKey="depenses" fill="hsl(var(--destructive))" name="Dépenses" radius={[4, 4, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </CardContent>
            </Card>
        </div>
    );
}
