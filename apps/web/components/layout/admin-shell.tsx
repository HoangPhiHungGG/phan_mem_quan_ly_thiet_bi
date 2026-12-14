"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Header } from "./header";
import { Sidebar } from "./sidebar";
import { useAuth } from "../auth/auth-provider";

const SIDEBAR_STORAGE_KEY = "pmqltb:sidebar-collapsed";

export function AdminShell({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading } = useAuth();
  const loginPage = pathname === "/dang-nhap";
  const changePasswordPage = pathname === "/doi-mat-khau";

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === "true") setCollapsed(true);
    } catch {
      /* ignore */
    }
  }, []);

  function toggleCollapse() {
    setCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  useEffect(() => {
    if (!loading && !user && !loginPage) {
      router.replace(`/dang-nhap?returnTo=${encodeURIComponent(pathname)}`);
    }
    if (!loading && user && loginPage) router.replace("/");
    if (!loading && user?.mustChangePassword && !changePasswordPage) {
      router.replace("/doi-mat-khau");
    }
  }, [changePasswordPage, loading, user, loginPage, pathname, router]);

  if (loginPage || changePasswordPage) return <>{children}</>;
  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F7FB]">
        <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white px-5 py-4 shadow-sm">
          <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" />
          <span className="text-sm font-medium text-[#64748B]">
            Đang kiểm tra phiên đăng nhập...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-[#F5F7FB]">
      <Suspense fallback={null}>
        <Sidebar
          open={menuOpen}
          collapsed={collapsed}
          onClose={() => setMenuOpen(false)}
        />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Suspense fallback={<div className="h-[68px] border-b border-[#E2E8F0] bg-white" />}>
          <Header
            collapsed={collapsed}
            onToggleCollapse={toggleCollapse}
            onOpenMenu={() => setMenuOpen(true)}
          />
        </Suspense>
        <main className="app-scroll min-w-0 flex-1 overflow-x-hidden overflow-y-auto">
          <div className="mx-auto w-full max-w-[1720px] p-4 sm:p-5 lg:p-7">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
