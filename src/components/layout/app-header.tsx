
import Link from 'next/link';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Settings, User, Menu, LogOut } from 'lucide-react';
import { CupcakeIcon } from '../icons';
import { ThemeToggle } from './theme-toggle';
import { useAuth } from '@/firebase';

export function AppHeader() {
  const auth = useAuth();
  const handleLogout = () => {
    auth.signOut();
  }

  return (
    <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-4 bg-transparent px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
            <div className="bg-primary text-primary-foreground p-1.5 rounded-lg">
                <CupcakeIcon className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-semibold text-foreground">
                WAMAS
            </h1>
        </Link>

      <div className="flex items-center gap-2">
        <ThemeToggle />
        <Button asChild variant="ghost" size="icon" className="rounded-full text-foreground/80 hover:bg-foreground/10">
            <Link href="/settings">
              <Settings className="h-5 w-5" />
            </Link>
        </Button>
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-full text-foreground/80 hover:bg-foreground/10">
                    <Menu className="h-5 w-5" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuLabel>Mon Compte</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                    <Link href="/staff">
                      <User className="mr-2 h-4 w-4" />
                      <span>Profil</span>
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                    <Link href="/settings">
                      <Settings className="mr-2 h-4 w-4" />
                      <span>Paramètres</span>
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout}>
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Déconnexion</span>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
