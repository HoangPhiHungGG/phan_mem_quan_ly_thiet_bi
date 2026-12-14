"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ArrowLeftRight,
  BarChart3,
  Briefcase,
  Building2,
  ClipboardCheck,
  FolderTree,
  Laptop,
  LayoutDashboard,
  MonitorSmartphone,
  Repeat,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Undo2,
  Users,
  Warehouse,
  Wrench,
  X,
} from "lucide-react";
import type { ComponentType } from "react";
import { cn } from "@/lib/utils";
import { useAuth } from "../auth/auth-provider";
import { Tooltip } from "../ui/tooltip";

type NavItem = {
  href: string;
  matchPath?: string;
  matchTab?: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  permission?: string;
};

type NavGroup = {
  label: string;
  items: NavItem[];
};

const navGroups: NavGroup[] = [
  {
    label: "Tổng quan",
    items: [{ href: "/", label: "Tổng quan", icon: LayoutDashboard }],
  },
  {
    label: "Tài sản & Kho",
    items: [
      { href: "/thiet-bi", label: "Quản lý thiết bị", icon: Laptop },
      { href: "/kho", label: "Kho thiết bị", icon: Warehouse },
    ],
  },
  {
    label: "Cấp phát / Thu hồi",
    items: [
      {
        href: "/cap-phat",
        label: "Cấp phát",
        icon: Send,
        permission: "operations.read",
      },
      {
        href: "/thu-hoi",
        label: "Thu hồi",
        icon: Undo2,
        permission: "operations.read",
      },
      {
        href: "/muon-tra",
        label: "Mượn / trả",
        icon: Repeat,
        permission: "operations.read",
      },
      {
        href: "/dieu-chuyen",
        label: "Điều chuyển",
        icon: ArrowLeftRight,
        permission: "operations.read",
      },
    ],
  },
  {
    label: "Tổ chức nhân sự",
    items: [
      {
        href: "/nhan-su?tab=departments",
        matchPath: "/nhan-su",
        matchTab: "departments",
        label: "Phòng ban",
        icon: Building2,
        permission: "catalog.read",
      },
      {
        href: "/nhan-su?tab=employees",
        matchPath: "/nhan-su",
        matchTab: "employees",
        label: "Nhân viên",
        icon: Users,
        permission: "catalog.read",
      },
      {
        href: "/nhan-su?tab=positions",
        matchPath: "/nhan-su",
        matchTab: "positions",
        label: "Chức vụ",
        icon: Briefcase,
        permission: "catalog.read",
      },
    ],
  },
  {
    label: "Bảo trì & Vòng đời",
    items: [
      {
        href: "/sua-chua",
        label: "Sửa chữa / Bảo trì",
        icon: Wrench,
        permission: "repair.view",
      },
      {
        href: "/kiem-ke",
        label: "Kiểm kê",
        icon: ClipboardCheck,
        permission: "inventory.view",
      },
      {
        href: "/thanh-ly",
        label: "Thanh lý",
        icon: Trash2,
        permission: "liquidation.view",
      },
    ],
  },
  {
    label: "Báo cáo & Hệ thống",
    items: [
      {
        href: "/bao-cao",
        label: "Báo cáo / Thống kê",
        icon: BarChart3,
        permission: "reports.read",
      },
      {
        href: "/quan-tri/tai-khoan",
        label: "Quản lý tài khoản",
        icon: ShieldCheck,
        permission: "users.view",
      },
      {
        href: "/danh-muc",
        label: "Danh mục",
        icon: FolderTree,
        permission: "catalog.read",
      },
      {
        href: "/tai-khoan",
        label: "Cài đặt",
        icon: SlidersHorizontal,
      },
    ],
  },
];

export function Sidebar({
  open,
  collapsed,
  onClose,
}: {
  open: boolean;
  collapsed: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get("tab") ?? "departments";
  const { hasPermission } = useAuth();

  const visibleGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => !item.permission || hasPermission(item.permission),
      ),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Đóng menu"
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[1px] md:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-dvh shrink-0 flex-col border-r border-[#E2E8F0] bg-white text-[#1E293B] shadow-xl transition-[width,transform] duration-200 md:static md:translate-x-0 md:shadow-none",
          open ? "translate-x-0" : "-translate-x-full",
          collapsed ? "w-[72px]" : "w-64",
        )}
      >
        <div
          className={cn(
            "flex h-[68px] shrink-0 items-center border-b border-[#E2E8F0]",
            collapsed ? "justify-center px-2" : "justify-between px-4",
          )}
        >
          <Link
            href="/"
            onClick={onClose}
            className="flex min-w-0 items-center gap-2.5"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2563EB] text-white shadow-xs">
              <MonitorSmartphone className="h-5 w-5" />
            </span>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-tight text-[#1E293B]">
                  Quản lý Tài sản CNTT
                </p>
                <p className="truncate text-[11px] text-[#64748B]">
                  Quản lý thiết bị IT
                </p>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 md:hidden"
            aria-label="Đóng menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="sidebar-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-4">
          {visibleGroups.map((group, groupIndex) => (
            <div key={group.label} className={cn(groupIndex > 0 && "mt-5")}>
              {!collapsed ? (
                <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                  {group.label}
                </p>
              ) : (
                groupIndex > 0 && (
                  <div className="mx-2 mb-2 border-t border-[#E2E8F0]" />
                )
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const isActive = item.matchPath
                    ? pathname.startsWith(item.matchPath) &&
                      currentTab === item.matchTab
                    : item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Tooltip label={item.label} enabled={collapsed} side="right">
                        <Link
                          href={item.href}
                          onClick={onClose}
                          className={cn(
            "relative flex h-10 items-center rounded-xl text-[13px] font-medium transition-colors",
                            collapsed ? "w-12 justify-center px-0" : "w-full gap-3 px-3",
                            isActive
                              ? "bg-[#EFF6FF] font-semibold text-[#1D4ED8] shadow-[inset_0_0_0_1px_rgba(37,99,235,0.07)] before:absolute before:bottom-2 before:left-0 before:top-2 before:w-[3px] before:rounded-r-full before:bg-[#2563EB]"
                              : "text-[#475569] hover:bg-slate-50 hover:text-[#1E293B]",
                          )}
                        >
                          <Icon
                            className={cn(
                              "h-4 w-4 shrink-0",
                              isActive ? "text-[#2563EB]" : "text-[#64748B]",
                            )}
                          />
                          {!collapsed && (
                            <span className="truncate">{item.label}</span>
                          )}
                        </Link>
                      </Tooltip>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <footer className="shrink-0 border-t border-[#E2E8F0] bg-slate-50/70 px-3 py-3">
          {collapsed ? (
            <p className="text-center text-[10px] font-semibold text-[#64748B]">
              IT
            </p>
          ) : (
            <div className="flex items-center justify-between text-[11px] text-[#64748B]">
              <span>Phòng IT nội bộ</span>
              <span className="rounded bg-slate-200/70 px-1.5 py-0.5 font-medium text-[#475569]">
                v0.1.0
              </span>
            </div>
          )}
        </footer>
      </aside>
    </>
  );
}
