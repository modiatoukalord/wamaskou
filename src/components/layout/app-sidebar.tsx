'use client';

import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
} from '@/components/ui/sidebar';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, ShoppingBag, Archive, PieChart } from 'lucide-react';
import { CupcakeIcon } from '../icons';

const navItems = [
  { href: '/', label: 'Tableau de bord', icon: LayoutDashboard },
  { href: '/sales', label: 'Commandes', icon: ShoppingBag },
  { href: '/inventory', label: 'Inventaire', icon: Archive },
  { href: '/staff', label: 'Analyses', icon: PieChart },
];

export function AppSidebar() {
  const pathname = usePathname();

  const getSanitizedPathname = (path: string) => {
    if (path === '/_not-found') return '/';
    const parts = path.split('/');
    if (parts.length <= 2) return path;
    return `/${parts[1]}`;
  };

  const activePath = getSanitizedPathname(pathname);

  return (
    <Sidebar collapsible="icon" className="border-r border-border/50 bg-card/5 backdrop-blur-xl">
      <SidebarHeader>
        <div className="flex items-center gap-2 justify-center group-data-[collapsible=icon]:justify-center">
          <div className="bg-primary text-primary-foreground p-1.5 rounded-lg">
            <CupcakeIcon className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-semibold text-foreground group-data-[collapsible=icon]:hidden">
            SweetSpot
          </h1>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu>
          {navItems.map((item) => (
            <SidebarMenuItem key={item.label}>
              <Link href={item.href}>
                <SidebarMenuButton
                  isActive={activePath === item.href}
                  tooltip={item.label}
                  className="group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:h-12 group-data-[collapsible=icon]:w-12"
                >
                  <item.icon className="text-primary" />
                  <span className="group-data-[collapsible=icon]:hidden">{item.label}</span>
                </SidebarMenuButton>
              </Link>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter className="group-data-[collapsible=icon]:hidden">
          {/* Footer content can be added here later */}
      </SidebarFooter>
    </Sidebar>
  );
}
