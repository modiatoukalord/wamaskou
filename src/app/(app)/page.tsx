'use client';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Area, AreaChart, ResponsiveContainer, Tooltip } from "recharts";
import { salesData, inventoryData } from "@/lib/data";

const chartData = [
  { day: 'Lun', sales: 450 },
  { day: 'Mar', sales: 600 },
  { day: 'Mer', sales: 750 },
  { day: 'Jeu', sales: 500 },
  { day: 'Ven', sales: 900 },
  { day: 'Sam', sales: 1200 },
  { day: 'Dim', sales: 850 },
];

export default function DashboardPage() {
  const totalRevenue = salesData.reduce((acc, sale) => sale.status === 'Paid' ? acc + sale.total : acc, 0);
  const lowStockItems = inventoryData.filter(item => item.stockLevel === 'Low Stock');
  const firstLowStockItem = lowStockItems[0];
  const bakingOrders = salesData.filter(s => s.status === 'Pending').slice(0,1);

  return (
    <div className="space-y-6">
      
      <div className="grid gap-6 md:grid-cols-3">
        <Card className="md:col-span-2 shadow-glow-cyan">
          <CardHeader>
            <CardTitle className="text-muted-foreground font-normal">Revenu Journalier</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-5xl font-bold text-foreground">
              {totalRevenue.toLocaleString('fr-FR')} Fcfa
            </div>
            <div className="h-64 mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -25, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <Tooltip
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card) / 0.5)',
                      borderColor: 'hsl(var(--border))',
                      borderRadius: 'var(--radius)',
                      backdropFilter: 'blur(4px)',
                    }}
                    cursor={{stroke: 'hsl(var(--primary))', strokeWidth: 1, strokeDasharray: "3 3"}}
                    labelClassName="font-bold"
                    formatter={(value: number) => [`${value.toLocaleString()} Fcfa`, 'Ventes']}
                  />
                  <Area type="monotone" dataKey="sales" stroke="hsl(var(--primary))" strokeWidth={2} fillOpacity={1} fill="url(#colorSales)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          {firstLowStockItem && (
             <Card className="shadow-glow-orange border-orange-400/40">
                <CardHeader>
                    <CardTitle className="text-sm font-normal text-muted-foreground">Alerte Inventaire</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold text-orange-400">{firstLowStockItem.name} (Bas)</div>
                    <p className="text-muted-foreground">{firstLowStockItem.quantity}{firstLowStockItem.unit} restants</p>
                </CardContent>
             </Card>
          )}

          {bakingOrders.map(order => (
            <Card key={order.id}>
                <CardHeader>
                    <CardTitle className="text-sm font-normal text-muted-foreground">Commandes en cours</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="font-bold">Commande #{order.id}</div>
                    <p className="text-muted-foreground">Statut: {order.status === 'Pending' ? 'En cours' : 'Terminé'}</p>
                    <div className="w-full bg-muted rounded-full h-2.5 mt-2">
                        <div className="bg-primary h-2.5 rounded-full" style={{width: "45%"}}></div>
                    </div>
                </CardContent>
            </Card>
          ))}
        </div>
      </div>

    </div>
  );
}
