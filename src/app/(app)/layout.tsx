
'use client';

import { FirebaseClientProvider } from "@/firebase/client-provider";
import { AppHeader } from "@/components/layout/app-header";

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <FirebaseClientProvider>
        <div className="flex min-h-screen flex-col">
          <AppHeader />
          <main className="flex-1 p-4 sm:p-6 lg:p-8">
              {children}
          </main>
        </div>
    </FirebaseClientProvider>
  );
}
