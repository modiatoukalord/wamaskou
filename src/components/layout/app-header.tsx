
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
import { Settings, User, LogOut } from 'lucide-react';
import { CupcakeIcon } from '../icons';
import { ThemeToggle } from './theme-toggle';
import { useAuth, useUser, useDoc, useMemoFirebase } from '@/firebase';
import { doc, collection } from 'firebase/firestore';
import type { StaffMember } from '@/lib/types';
import { useFirebase } from '@/firebase';

export function AppHeader() {
  const { auth, firestore } = useFirebase();
  const { user } = useUser();

  const employeeDocRef = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return doc(collection(firestore, 'employees'), user.uid);
  }, [firestore, user]);

  const { data: employeeData } = useDoc<StaffMember>(employeeDocRef);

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
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={user?.photoURL || ''} alt={employeeData?.name || ''} />
                      <AvatarFallback>
                        {employeeData ? employeeData.name.charAt(0).toUpperCase() : <User className="h-4 w-4" />}
                      </AvatarFallback>
                    </Avatar>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuLabel>{employeeData?.name || 'Mon Compte'}</DropdownMenuLabel>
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
