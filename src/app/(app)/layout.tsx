
'use client';

import { FirebaseClientProvider } from "@/firebase/client-provider";
import { AppHeader } from "@/components/layout/app-header";
import { useUser } from "@/firebase";
import { useRouter, usePathname } from "next/navigation";
import { useEffect } from "react";
import { useUserPermissions } from "@/lib/permissions";

function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { user, isUserLoading } = useUser();
  const { allowedRoutes, isLoading: isLoadingPermissions } = useUserPermissions();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const isAuthReady = !isUserLoading;
    const isPermissionsReady = !isLoadingPermissions;

    // Redirect to login if not authenticated
    if (isAuthReady && !user) {
      router.replace('/login');
      return;
    }

    // Once authentication and permissions are loaded, check access
    if (isAuthReady && user && isPermissionsReady) {
      // Allow access to the root dashboard page
      if (pathname === '/') {
        return;
      }
      
      // Check if the current route is in the set of allowed routes
      if (allowedRoutes.size > 0 && !allowedRoutes.has(pathname)) {
        console.warn(`Access denied to ${pathname}. Redirecting to homepage.`);
        router.replace('/');
      }
    }
  }, [user, isUserLoading, allowedRoutes, isLoadingPermissions, router, pathname]);

  // Show a loader while auth state or permissions are being determined
  if (isUserLoading || isLoadingPermissions) {
    return (
        <div className="flex min-h-screen items-center justify-center">
            {/* You can add a more sophisticated loader here */}
            <p>Chargement...</p>
        </div>
    );
  }
  
  // If not authenticated yet, return null to prevent flicker
  if (!user) {
    return null;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {children}
      </main>
    </div>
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
