'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ArrowLeft } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';
import { salesData, expensesData } from '@/lib/data';

// Process data for charts
const monthlyFinancials = salesData.reduce((acc, sale) => {
    if (sale.status === 'Paid') {
        const month = new Date(sale.date).toLocaleString('default', { month: 'short' });
        if (!acc[month]) {
            acc[month] = { name: month, revenus: 0, depenses: 0 };
        }
        acc[month].revenus += sale.total;
    }
    return acc;
}, {} as Record<string, { name: string; revenus: number; depenses: number }>);

expensesData.forEach(expense => {
    const month = new Date(expense.date).toLocaleString('default', { month: 'short' });
    if (!monthlyFinancials[month]) {
        monthlyFinancials[month] = { name: month, revenus: 0, depenses: 0 };
    }
    monthlyFinancials[month].depenses += expense.amount;
});

const chartData = Object.values(monthlyFinancials).sort((a, b) => {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return months.indexOf(a.name) - months.indexOf(b.name);
});


export default function ReportsPage() {
    return (
        <div className="space-y-6">
            <div className="flex items-center gap-4">
                <Button asChild variant="outline" size="icon">
                    <Link href="/">
                        <ArrowLeft className="h-4 w-4" />
                        <span className="sr-only">Retour</span>
                    </Link>
                </Button>
                <h1 className="text-3xl font-headline font-bold tracking-tight">Rapports Financiers</h1>
            </div>

            <Card className="col-span-1 lg:col-span-2">
                <CardHeader>
                    <CardTitle className="font-headline">Aperçu Mensuel</CardTitle>
                    <CardDescription>Revenus vs Dépenses par mois.</CardDescription>
                </CardHeader>
                <CardContent>
                    <ResponsiveContainer width="100%" height={400}>
                        <BarChart data={chartData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                            <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" />
                            <YAxis stroke="hsl(var(--muted-foreground))" />
                            <Tooltip
                                contentStyle={{
                                    backgroundColor: 'hsl(var(--card))',
                                    borderColor: 'hsl(var(--border))',
                                }}
                            />
                            <Legend />
                            <Bar dataKey="revenus" fill="hsl(var(--primary))" name="Revenus" />
                            <Bar dataKey="depenses" fill="hsl(var(--destructive))" name="Dépenses" />
                        </BarChart>
                    </ResponsiveContainer>
                </CardContent>
            </Card>
        </div>
    );
}
