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
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, Briefcase, Home, Inbox, DollarSign, Users, PanelLeft } from 'lucide-react';
import { CupcakeIcon } from '../icons';

const navItems = [
  { href: '/', label: 'Dashboard', icon: Home },
  { href: '/sales', label: 'Sales & Orders', icon: DollarSign },
  { href: '/inventory', label: 'Inventory', icon: Inbox },
  { href: '/expenses', label: 'Expenses', icon: Briefcase },
  { href: '/staff', label: 'Staff', icon: Users },
  { href: '/recipes', label: 'Recipe Scaler', icon: BookOpen },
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
    <Sidebar>
      <SidebarHeader>
        <div className="flex items-center gap-2">
          <div className="bg-primary text-primary-foreground p-1.5 rounded-lg">
            <CupcakeIcon className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-headline font-semibold text-primary group-data-[collapsible=icon]:hidden">
            SweetSpot
          </h1>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu>
          {navItems.map((item) => (
            <SidebarMenuItem key={item.label}>
              <Link href={item.href} passHref legacyBehavior>
                <SidebarMenuButton
                  isActive={activePath === item.href}
                  tooltip={item.label}
                >
                  <item.icon />
                  <span>{item.label}</span>
                </SidebarMenuButton>
              </Link>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>
        <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10">
            <AvatarImage src="https://picsum.photos/seed/1/40/40" data-ai-hint="person portrait" />
            <AvatarFallback>JD</AvatarFallback>
          </Avatar>
          <div className="flex flex-col group-data-[collapsible=icon]:hidden">
            <span className="font-semibold text-sm font-headline">Jane Doe</span>
            <span className="text-xs text-muted-foreground">Bakery Owner</span>
          </div>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
