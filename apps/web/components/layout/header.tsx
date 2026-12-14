"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  Circle,
  KeyRound,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  User,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { getApiUrl } from "@/lib/api";
import { getRouteMeta } from "@/lib/navigation";
import { useAuth } from "../auth/auth-provider";
import { Breadcrumb } from "../ui/breadcrumb";
import { NotificationBell } from "./notification-bell";

type ApiStatus = "loading" | "connected" | "error";

export function Header({
  collapsed,
  onToggleCollapse,
  onOpenMenu,
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenMenu: () => void;
}) {
  const [apiStatus, setApiStatus] = useState<ApiStatus>("loading");
  const [accountOpen, setAccountOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState("");
  const accountRef = useRef<HTMLDivElement>(null);
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const meta = useMemo(
    () => getRouteMeta(pathname, searchParams.toString()),
    [pathname, searchParams],
  );

  const initials = useMemo(() => {
    const name = user?.displayName?.trim() || "IT";
    const parts = name.split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }, [user?.displayName]);

  async function handleLogout() {
    await logout();
    router.replace("/dang-nhap");
  }

  function handleQuickSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = quickSearch.trim();
    if (!q) {
      router.push("/thiet-bi");
      return;
    }
    router.push(`/thiet-bi?q=${encodeURIComponent(q)}`);
  }

  useEffect(() => {
    const onOutside = (event: MouseEvent) => {
      if (
        accountRef.current &&
        !accountRef.current.contains(event.target as Node)
      ) {
        setAccountOpen(false);
      }
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAccountOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEscape);
    };
  }, []);

  useEffect(() => {
    const checkHealth = async () => {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        const res = await fetch(`${getApiUrl()}/api/health`, {
          signal: controller.signal,
        });
        clearTimeout(timeout);
        setApiStatus(res.ok ? "connected" : "error");
      } catch {
        setApiStatus("error");
      }
    };

    void checkHealth();
    const interval = setInterval(() => void checkHealth(), 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-[68px] shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white/95 px-4 backdrop-blur-sm md:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMenu}
          className="rounded-lg p-2 text-[#64748B] transition-colors hover:bg-slate-100 hover:text-[#1E293B] md:hidden"
          aria-label="Mở menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden rounded-lg p-2 text-[#64748B] transition-colors hover:bg-slate-100 hover:text-[#1E293B] md:inline-flex"
          aria-label={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
          title={collapsed ? "Mở rộng sidebar" : "Thu gọn sidebar"}
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>

        <div className="min-w-0">
          <Breadcrumb items={meta.breadcrumb} className="hidden sm:flex" />
          <p className="truncate text-sm font-semibold text-[#1E293B] sm:text-[15px]">
            {meta.title}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <form
          onSubmit={handleQuickSearch}
          className="relative hidden lg:block"
          role="search"
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={quickSearch}
            onChange={(e) => setQuickSearch(e.target.value)}
            placeholder="Tìm nhanh mã TB, serial, tên..."
            className="h-9 w-64 rounded-lg border border-[#E2E8F0] bg-slate-50/70 pl-8 pr-3 text-xs text-[#1E293B] placeholder:text-[#94A3B8] transition-colors focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
          />
        </form>

        <div
          className={cn(
            "hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium xl:flex",
            apiStatus === "connected" &&
              "border-emerald-200 bg-emerald-50 text-emerald-700",
            apiStatus === "error" && "border-red-200 bg-red-50 text-red-700",
            apiStatus === "loading" &&
              "border-slate-200 bg-slate-50 text-[#64748B]",
          )}
          title="Trạng thái kết nối máy chủ API"
        >
          <Circle
            className={cn(
              "h-2 w-2 fill-current",
              apiStatus === "connected" && "text-emerald-500",
              apiStatus === "error" && "text-red-500",
              apiStatus === "loading" && "animate-pulse text-slate-400",
            )}
          />
          {apiStatus === "connected" && "Hệ thống ổn định"}
          {apiStatus === "error" && "Mất kết nối API"}
          {apiStatus === "loading" && "Đang kết nối..."}
        </div>

        <NotificationBell />

        <div className="relative" ref={accountRef}>
          <button
            type="button"
            onClick={() => setAccountOpen((value) => !value)}
            className="flex items-center gap-2.5 rounded-lg border border-transparent px-2 py-1.5 transition-colors hover:border-[#E2E8F0] hover:bg-slate-50"
            aria-label="Menu tài khoản"
            aria-expanded={accountOpen}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-xs font-semibold text-[#2563EB] ring-1 ring-blue-200">
              {initials}
            </span>
            <div className="hidden text-left md:block">
              <p className="max-w-36 truncate text-xs font-semibold text-[#1E293B]">
                {user?.displayName}
              </p>
              <p className="max-w-36 truncate text-[11px] text-[#64748B]">
                {user?.employeeCode || user?.email}
              </p>
            </div>
            <ChevronDown className="hidden h-3.5 w-3.5 text-[#64748B] md:block" />
          </button>

          {accountOpen && (
            <div className="absolute right-0 z-50 mt-2 w-60 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg">
              <div className="border-b border-[#E2E8F0] px-3 py-2.5">
                <p className="truncate text-sm font-semibold text-[#1E293B]">
                  {user?.displayName}
                </p>
                <p className="truncate text-xs text-[#64748B]">{user?.email}</p>
              </div>
              <div className="py-1">
                <Link
                  href="/tai-khoan"
                  onClick={() => setAccountOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[#1E293B] transition-colors hover:bg-slate-100"
                >
                  <User className="h-4 w-4 text-[#64748B]" />
                  Thông tin tài khoản
                </Link>
                <Link
                  href="/doi-mat-khau"
                  onClick={() => setAccountOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[#1E293B] transition-colors hover:bg-slate-100"
                >
                  <KeyRound className="h-4 w-4 text-[#64748B]" />
                  Đổi mật khẩu
                </Link>
              </div>
              <div className="border-t border-[#E2E8F0] pt-1">
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4" />
                  Đăng xuất
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
