'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Settings, User, LogOut } from 'lucide-react';
import { CupcakeIcon } from '../icons';
import { ThemeToggle } from './theme-toggle';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useFirebase } from '@/firebase';
import { signOut } from 'firebase/auth';
import { usePathname, useRouter } from 'next/navigation';
import { ChangePasswordDialog } from '@/components/auth/change-password-dialog';
import { useUserPermissions, allNavItems } from '@/lib/permissions';
import { useMemo } from 'react';
import { cn } from '@/lib/utils';


export function AppHeader() {
  const { auth, user } = useFirebase();
  const router = useRouter();
  const pathname = usePathname();
  const { allowedRoutes, isLoading: isLoadingPermissions } = useUserPermissions();

  const navItems = useMemo(() => {
    if (isLoadingPermissions) return [];
    const permittedRoutes = new Set(allowedRoutes);
    // Exclude settings from main nav, as it has a dedicated button
    return allNavItems.filter(item => permittedRoutes.has(item.href) && item.href !== '/settings');
  }, [allowedRoutes, isLoadingPermissions]);

  const handleSignOut = async () => {
    if (auth) {
      await signOut(auth);
      router.push('/login');
    }
  };

  return (
    <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-4 border-b border-border/50 bg-card/50 backdrop-blur-lg px-4 sm:px-6">
        <div className="flex items-center gap-2">
            <Link href="/" className="flex items-center gap-2">
                <div className="bg-primary text-primary-foreground p-1.5 rounded-lg">
                    <CupcakeIcon className="w-6 h-6" />
                </div>
                <h1 className="text-xl font-semibold text-foreground hidden sm:block">
                    WAMAS
                </h1>
            </Link>
        </div>

        <nav className="flex-1 flex justify-center">
            <TooltipProvider delayDuration={0}>
                <div className="flex items-center gap-1 sm:gap-2 p-1 bg-muted/50 rounded-full">
                    {navItems.map((item) => {
                        const isActive = pathname === item.href;
                        return (
                            <Tooltip key={item.href}>
                                <TooltipTrigger asChild>
                                    <Button asChild variant={isActive ? "secondary" : "ghost"} size="icon" className={cn("rounded-full", isActive && "shadow-inner bg-background")}>
                                        <Link href={item.href}>
                                            <item.icon className="h-5 w-5" />
                                            <span className="sr-only">{item.label}</span>
                                        </Link>
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent side="bottom">
                                    <p>{item.label}</p>
                                </TooltipContent>
                            </Tooltip>
                        )
                    })}
                </div>
            </TooltipProvider>
        </nav>


      <div className="flex items-center gap-1 sm:gap-2">
        <ThemeToggle />
        <TooltipProvider delayDuration={0}>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button asChild variant="ghost" size="icon" className="rounded-full text-foreground/80 hover:bg-foreground/10">
                        <Link href="/settings">
                        <Settings className="h-5 w-5" />
                        </Link>
                    </Button>
                </TooltipTrigger>
                 <TooltipContent side="bottom">
                    <p>Paramètres</p>
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
        
        {user && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-full text-foreground/80 hover:bg-foreground/10">
                <User className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>
                <p>Connecté en tant que</p>
                <p className="font-medium text-foreground">{user.email}</p>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <ChangePasswordDialog />
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleSignOut} className="text-destructive">
                <LogOut className="mr-2 h-4 w-4" />
                <span>Se déconnecter</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </header>
  );
}
