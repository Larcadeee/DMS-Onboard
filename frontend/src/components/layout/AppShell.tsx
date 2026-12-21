"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import Sidebar from "./Sidebar";
import Header from "./Header";
import AuthGuard from "./AuthGuard";
import { useSidebarState } from "./SidebarState";

/**
 * Shared application shell for every authenticated page.
 * Applied once via app/(app)/layout.tsx — pages must NOT wrap
 * themselves in it individually.
 */
export default function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const { collapsed, toggleCollapsed } = useSidebarState();

  return (
    <AuthGuard>
      <div className="flex min-h-screen bg-background text-foreground">
        <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} collapsed={collapsed} />

        <div className="flex min-h-screen min-w-0 flex-1 flex-col">
          <Header
            collapsed={collapsed}
            onMenu={() => setMobileOpen(true)}
            onCollapse={toggleCollapsed}
          />

          <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
            <div className="page-transition w-full min-w-0" key={pathname}>
              {children}
            </div>
          </main>
        </div>
      </div>
    </AuthGuard>
  );
}
