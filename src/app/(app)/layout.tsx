'use client';

import { FirebaseClientProvider } from "@/firebase/client-provider";
import { AppHeader } from "@/components/layout/app-header";
import { useUser } from "@/firebase";
import { useRouter, usePathname } from "next/navigation";
import React, { useEffect, useMemo } from "react";
import { useUserPermissions } from "@/lib/permissions";
import { SidebarProvider, Sidebar, SidebarTrigger, SidebarInset, SidebarMenu, SidebarMenuItem, SidebarMenuButton } from "@/components/ui/sidebar";
import { allNavItems } from "@/lib/permissions";
import Link from "next/link";
import { CupcakeIcon } from "@/components/icons";

function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { user, isUserLoading } = useUser();
  const { allowedRoutes, isLoading: isLoadingPermissions } = useUserPermissions();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const isAuthReady = !isUserLoading;
    const isPermissionsReady = !isLoadingPermissions;

    if (isAuthReady && !user) {
      router.replace('/login');
      return;
    }

    if (isAuthReady && user && isPermissionsReady) {
      if (pathname === '/') {
        return;
      }
      
      if (allowedRoutes.size > 0 && !allowedRoutes.has(pathname)) {
        console.warn(`Access denied to ${pathname}. Redirecting to homepage.`);
        router.replace('/');
      }
    }
  }, [user, isUserLoading, allowedRoutes, isLoadingPermissions, router, pathname]);

  const navItems = useMemo(() => {
    if (isLoadingPermissions) return [];
    const permittedRoutes = new Set(allowedRoutes);
    return allNavItems.filter(item => permittedRoutes.has(item.href) || item.href === '/settings'); // Always show settings for header link
  }, [allowedRoutes, isLoadingPermissions]);

  if (isUserLoading || isLoadingPermissions) {
    return (
        <div className="flex min-h-screen items-center justify-center">
            <p>Chargement...</p>
        </div>
    );
  }
  
  if (!user) {
    return null;
  }

  return (
    <SidebarProvider>
      <div className="flex min-h-screen flex-col">
        <Sidebar>
            <div className="flex flex-col h-full">
                <div className="p-4 flex items-center gap-2 border-b border-sidebar-border">
                   <Link href="/" className="flex items-center gap-2">
                        <div className="bg-primary text-primary-foreground p-1.5 rounded-lg">
                            <CupcakeIcon className="w-6 h-6" />
                        </div>
                   </Link>
                    <h1 className="text-xl font-semibold text-foreground group-data-[collapsible=icon]:hidden">
                        WAMAS
                    </h1>
                </div>
                <div className="flex-1 overflow-y-auto">
                    <SidebarMenu className="p-2">
                        {navItems.map((item) => (
                        <SidebarMenuItem key={item.href}>
                            <Link href={item.href} passHref>
                            <SidebarMenuButton asChild tooltip={item.label} isActive={pathname === item.href}>
                                <div>
                                    <item.icon />
                                    <span>{item.label}</span>
                                </div>
                            </SidebarMenuButton>
                            </Link>
                        </SidebarMenuItem>
                        ))}
                    </SidebarMenu>
                </div>
            </div>
        </Sidebar>
        
        <SidebarInset>
            <AppHeader />
            <main className="flex-1 p-4 sm:p-6 lg:p-8">
                {children}
            </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <FirebaseClientProvider>
        <ProtectedLayout>
            {children}
        </ProtectedLayout>
    </FirebaseClientProvider>
  );
}
