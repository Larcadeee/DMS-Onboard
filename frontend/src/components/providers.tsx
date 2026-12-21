"use client";

import { Suspense } from "react";
import { AuthProvider } from "@/lib/auth";
import { ToastProvider } from "@/components/ui/Toast";
import { SidebarStateProvider } from "@/components/layout/SidebarState";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <SidebarStateProvider>
        <ToastProvider>
          <Suspense fallback={null}>{children}</Suspense>
        </ToastProvider>
      </SidebarStateProvider>
    </AuthProvider>
  );
}