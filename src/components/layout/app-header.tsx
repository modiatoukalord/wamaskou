
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Settings, User } from 'lucide-react';
import { CupcakeIcon } from '../icons';
import { ThemeToggle } from './theme-toggle';

export function AppHeader() {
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
        <Button asChild variant="ghost" size="icon" className="rounded-full text-foreground/80 hover:bg-foreground/10">
             <Link href="/login">
              <User className="h-5 w-5" />
            </Link>
        </Button>
      </div>
    </header>
  );
}
