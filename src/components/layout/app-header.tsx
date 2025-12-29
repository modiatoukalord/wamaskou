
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
import { useFirebase } from '@/firebase';
import { signOut } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { ChangePasswordDialog } from '@/components/auth/change-password-dialog';
import { SidebarTrigger } from '../ui/sidebar';

export function AppHeader() {
  const { auth, user } = useFirebase();
  const router = useRouter();

  const handleSignOut = async () => {
    if (auth) {
      await signOut(auth);
      router.push('/login');
    }
  };

  return (
    <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-4 border-b border-border/50 bg-transparent px-4 sm:px-6">
        <div className="flex items-center gap-2">
            <SidebarTrigger className="md:hidden"/>
            <Link href="/" className="hidden items-center gap-2 md:flex">
                <div className="bg-primary text-primary-foreground p-1.5 rounded-lg">
                    <CupcakeIcon className="w-6 h-6" />
                </div>
                <h1 className="text-xl font-semibold text-foreground">
                    WAMAS BUSINESS
                </h1>
            </Link>
        </div>


      <div className="flex items-center gap-2">
        <ThemeToggle />
        <Button asChild variant="ghost" size="icon" className="rounded-full text-foreground/80 hover:bg-foreground/10">
            <Link href="/settings">
              <Settings className="h-5 w-5" />
            </Link>
        </Button>
        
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
