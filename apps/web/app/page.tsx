"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Archive,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Database,
  HardDrive,
  Laptop,
  RefreshCw,
  Server,
  ShieldAlert,
  Settings2,
  Wrench,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AllocationTrendChart,
  DepartmentBarsChart,
  DeviceGroupsChart,
  StatusDonutChart,
  type AllocationPoint,
  type GroupDistItem,
  type StatusDistItem,
} from "@/components/dashboard/charts";
import { cn } from "@/lib/utils";

type DashboardSummary = {
  generatedAt: string;
  permissions: Record<string, boolean>;
  assets?: {
    totalDevices?: number;
    inUseDevices?: number;
    inStockDevices?: number;
    repairing?: number;
    maintaining?: number;
    broken?: number;
    expiringWarranty?: number;
  };
  deviceStatus?: StatusDistItem[];
  deviceGroups?: GroupDistItem[];
  deviceTypes?: GroupDistItem[];
  departments?: GroupDistItem[];
  allocationTrend?: AllocationPoint[];
  alerts: {
    key: string;
    label: string;
    count: number;
    severity: string;
    href: string;
  }[];
  loans?: {
    id: string;
    code: string;
    borrower: string;
    devices: string;
    dueDate?: string;
    status: string;
    attention: "OVERDUE" | "DUE_SOON" | "ACTIVE";
  }[];
  repairs?: {
    id: string;
    code: string;
    asset: string;
    status: string;
    expectedCompletionAt?: string;
    responsible: string;
    overdue: boolean;
  }[];
  recentActivities: {
    id: string;
    at: string;
    actor: string;
    action?: string;
    description: string;
    code?: string;
  }[];
  system?: { api: string; database: string; uptime: number };
};

const numberFmt = new Intl.NumberFormat("vi-VN");
const dateFmt = new Intl.DateTimeFormat("vi-VN");
const dateTimeFmt = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function DashboardSkeleton() {
  return (
    <div className="space-y-5" aria-label="Đang tải Dashboard">
      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7">
        {Array.from({ length: 7 }).map((_, idx) => (
          <div
            key={idx}
            className="h-[148px] rounded-2xl border border-[#E2E8F0] bg-white p-4"
          >
            <Skeleton className="h-9 w-9 rounded-lg" />
            <Skeleton className="mt-4 h-7 w-16" />
            <Skeleton className="mt-2 h-3 w-24" />
          </div>
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-12">
        <Skeleton className="h-80 xl:col-span-7" />
        <Skeleton className="h-80 xl:col-span-5" />
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <Skeleton className="h-72" />
        <Skeleton className="h-72" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadSummary = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const result = await apiFetch<{ data: DashboardSummary }>(
        "/api/dashboard/summary",
      );
      setSummary(result.data);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Không thể tải dữ liệu Dashboard.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadSummary(false);
  }, [loadSummary]);

  const kpis = useMemo(() => {
    const assets = summary?.assets;
    if (!assets) return [];
    const total = assets.totalDevices ?? 0;
    const pct = (val?: number) =>
      total > 0 && typeof val === "number"
        ? `${Math.round((val / total) * 100)}% tổng tài sản`
        : undefined;

    return [
      {
        label: "Tổng số thiết bị",
        value: assets.totalDevices,
        sub: "Đang quản lý trong hệ thống",
        icon: HardDrive,
        href: "/thiet-bi",
        iconClass: "bg-blue-50 text-[#2563EB]",
      },
      {
        label: "Đang sử dụng",
        value: assets.inUseDevices,
        sub: pct(assets.inUseDevices) ?? "Đã bàn giao nhân viên",
        icon: Laptop,
        href: "/thiet-bi?usageStatus=DANG_SU_DUNG",
        iconClass: "bg-indigo-50 text-indigo-600",
      },
      {
        label: "Chưa sử dụng",
        value: assets.inStockDevices,
        sub: pct(assets.inStockDevices) ?? "Sẵn sàng cấp phát",
        icon: Archive,
        href: "/thiet-bi?usageStatus=CHUA_SU_DUNG",
        iconClass: "bg-emerald-50 text-emerald-600",
      },
      {
        label: "Đang sửa chữa",
        value: assets.repairing,
        sub: "Đang xử lý kỹ thuật",
        icon: Wrench,
        href: "/sua-chua",
        iconClass: "bg-amber-50 text-amber-600",
      },
      {
        label: "Đang bảo trì",
        value: assets.maintaining ?? 0,
        sub: "Bảo dưỡng định kỳ",
        icon: Settings2,
        href: "/thiet-bi?usageStatus=DANG_BAO_TRI",
        iconClass: "bg-violet-50 text-violet-600",
      },
      {
        label: "Thiết bị hỏng",
        value: assets.broken ?? 0,
        sub: "Cần kiểm tra / thanh lý",
        icon: AlertOctagon,
        href: "/thiet-bi?techCondition=BROKEN",
        iconClass: "bg-red-50 text-red-600",
      },
      {
        label: "Sắp hết hạn BH",
        value: assets.expiringWarranty ?? 0,
        sub: "Trong 30 ngày tới",
        icon: ShieldAlert,
        href: "/thiet-bi?warrantyStatus=expiring",
        iconClass: "bg-orange-50 text-orange-600",
      },
    ].filter((item) => typeof item.value === "number");
  }, [summary]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tổng quan thiết bị IT"
        description="Theo dõi tình trạng tài sản, phân bổ phòng ban và các cảnh báo vận hành"
        actions={
          <div className="flex items-center gap-3">
            {summary && (
              <span className="hidden text-xs text-[#64748B] sm:inline">
                Cập nhật lúc {dateTimeFmt.format(new Date(summary.generatedAt))}
              </span>
            )}
            <Button
              variant="outline"
              size="sm"
              loading={refreshing}
              onClick={() => void loadSummary(true)}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Làm mới
            </Button>
          </div>
        }
      />

      {loading ? (
        <DashboardSkeleton />
      ) : error ? (
        <ErrorState
          title="Không thể tải dữ liệu Dashboard"
          description={error}
          onRetry={() => void loadSummary(false)}
        />
      ) : summary ? (
        <>
          {/* 7 Statistic Cards */}
          {kpis.length > 0 && (
            <section
              aria-label="Chỉ số thống kê chính"
              className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7"
            >
              {kpis.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className="group flex min-h-[148px] flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.025)] transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-[0_8px_22px_rgba(37,99,235,0.09)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={cn("rounded-lg p-2", item.iconClass)}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <ChevronRight className="h-4 w-4 text-slate-300 transition-colors group-hover:text-[#2563EB]" />
                    </div>
                    <div className="mt-3">
                      <p className="text-2xl font-bold tracking-tight text-[#1E293B]">
                        {numberFmt.format(item.value ?? 0)}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-[#334155]">
                        {item.label}
                      </p>
                      {item.sub && (
                        <p className="mt-0.5 truncate text-[11px] text-[#64748B]">
                          {item.sub}
                        </p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </section>
          )}

          {/* Cảnh báo vận hành */}
          {summary.alerts.length > 0 && (
            <Card>
              <CardHeader className="py-3.5">
                <div>
                  <CardTitle>Cảnh báo & Cần kiểm tra</CardTitle>
                  <CardDescription>
                    Các hạng mục thiết bị và phiếu nghiệp vụ cần xử lý sớm
                  </CardDescription>
                </div>
                <Badge variant="warning" dot>
                  {summary.alerts.length} cảnh báo
                </Badge>
              </CardHeader>
              <CardContent className="p-4">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {summary.alerts.map((alert) => (
                    <Link
                      key={alert.key}
                      href={alert.href}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border p-3.5 transition-colors hover:bg-slate-50",
                        alert.severity === "danger"
                          ? "border-red-200 bg-red-50/40 hover:bg-red-50/70"
                          : alert.severity === "warning"
                            ? "border-amber-200 bg-amber-50/40 hover:bg-amber-50/70"
                            : "border-[#E2E8F0] bg-white",
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                          alert.severity === "danger"
                            ? "bg-red-100 text-red-600"
                            : alert.severity === "warning"
                              ? "bg-amber-100 text-amber-600"
                              : "bg-slate-100 text-[#64748B]",
                        )}
                      >
                        <AlertTriangle className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-lg font-bold leading-none text-[#1E293B]">
                          {numberFmt.format(alert.count)}
                        </p>
                        <p className="mt-1 truncate text-xs font-medium text-[#475569]">
                          {alert.label}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Biểu đồ chính: 7 nhóm thiết bị + Tỷ lệ trạng thái */}
          <div className="grid gap-5 xl:grid-cols-12">
            {summary.deviceGroups && (
              <Card className="xl:col-span-7">
                <CardHeader>
                  <div>
                    <CardTitle>Thiết bị theo 7 nhóm IT</CardTitle>
                    <CardDescription>
                      Thống kê số lượng thiết bị đang hoạt động theo từng nhóm
                    </CardDescription>
                  </div>
                  <Link
                    href="/thiet-bi"
                    className="text-xs font-medium text-[#2563EB] hover:underline"
                  >
                    Xem danh sách
                  </Link>
                </CardHeader>
                <CardContent>
                  <DeviceGroupsChart rows={summary.deviceGroups} />
                </CardContent>
              </Card>
            )}

            {summary.deviceStatus && (
              <Card className="xl:col-span-5">
                <CardHeader>
                  <div>
                    <CardTitle>Tỷ lệ trạng thái thiết bị</CardTitle>
                    <CardDescription>
                      Phân bổ theo tình trạng sử dụng hiện tại
                    </CardDescription>
                  </div>
                </CardHeader>
                <CardContent>
                  <StatusDonutChart rows={summary.deviceStatus} />
                </CardContent>
              </Card>
            )}
          </div>

          {/* Biểu đồ phòng ban + Thống kê cấp phát theo thời gian */}
          <div className="grid gap-5 xl:grid-cols-2">
            {summary.departments && (
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Thiết bị theo phòng ban</CardTitle>
                    <CardDescription>
                      Số lượng tài sản IT đang được bàn giao tại các bộ phận
                    </CardDescription>
                  </div>
                  <Link
                    href="/nhan-su?tab=departments"
                    className="text-xs font-medium text-[#2563EB] hover:underline"
                  >
                    Phòng ban
                  </Link>
                </CardHeader>
                <CardContent>
                  <DepartmentBarsChart rows={summary.departments} />
                </CardContent>
              </Card>
            )}

            {summary.allocationTrend && (
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Thống kê cấp phát theo thời gian</CardTitle>
                    <CardDescription>
                      Số lượng phiếu cấp phát, thu hồi và cho mượn trong 6 tháng qua
                    </CardDescription>
                  </div>
                  <Link
                    href="/cap-phat"
                    className="text-xs font-medium text-[#2563EB] hover:underline"
                  >
                    Nghiệp vụ
                  </Link>
                </CardHeader>
                <CardContent>
                  <AllocationTrendChart points={summary.allocationTrend} />
                </CardContent>
              </Card>
            )}
          </div>

          {/* Hoạt động gần đây & Sửa chữa / Phiếu mượn */}
          <div className="grid gap-5 xl:grid-cols-12">
            <Card className="xl:col-span-5">
              <CardHeader>
                <div>
                  <CardTitle>Hoạt động gần đây</CardTitle>
                  <CardDescription>
                    Nhật ký cấp phát, thu hồi, nhập kho và sửa chữa mới nhất
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {summary.recentActivities.length ? (
                  <div className="divide-y divide-[#E2E8F0]">
                    {summary.recentActivities.map((item) => (
                      <div key={item.id} className="flex gap-3 px-5 py-3">
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#2563EB]">
                          <Activity className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0 flex-1 text-sm">
                          <p className="text-[#1E293B]">
                            <strong className="font-semibold">
                              {item.actor}
                            </strong>{" "}
                            <span className="text-[#475569]">
                              {item.description}
                            </span>
                            {item.code && (
                              <span className="ml-1 font-semibold text-[#2563EB]">
                                {item.code}
                              </span>
                            )}
                          </p>
                          <p className="mt-0.5 text-xs text-[#94A3B8]">
                            {dateTimeFmt.format(new Date(item.at))}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    className="border-0 py-10"
                    title="Chưa có hoạt động gần đây"
                  />
                )}
              </CardContent>
            </Card>

            <div className="grid gap-5 xl:col-span-7">
              {summary.repairs && <RepairPanel rows={summary.repairs} />}
              {summary.loans && <LoanPanel rows={summary.loans} />}
            </div>
          </div>

          {summary.system && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-[#E2E8F0] bg-white px-5 py-3 text-xs text-[#64748B]">
              <span className="font-semibold text-[#1E293B]">
                Tình trạng máy chủ
              </span>
              <span className="flex items-center gap-1.5">
                <Server className="h-3.5 w-3.5" />
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                API đang hoạt động
              </span>
              <span className="flex items-center gap-1.5">
                <Database className="h-3.5 w-3.5" />
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                MongoDB đã kết nối
              </span>
              <span className="flex items-center gap-1.5">
                <Clock3 className="h-3.5 w-3.5" />
                Uptime {numberFmt.format(summary.system.uptime)} giây
              </span>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}

function LoanPanel({ rows }: { rows: NonNullable<DashboardSummary["loans"]> }) {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Phiếu mượn cần theo dõi</CardTitle>
          <CardDescription>
            Ưu tiên phiếu quá hạn hoặc sắp đến hạn trả
          </CardDescription>
        </div>
        <Link
          href="/muon-tra"
          className="text-xs font-medium text-[#2563EB] hover:underline"
        >
          Xem tất cả
        </Link>
      </CardHeader>
      <CardContent className="p-0">
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="border-b border-[#E2E8F0] bg-slate-50/80 text-left text-xs uppercase tracking-wider text-[#64748B]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Mã phiếu</th>
                  <th className="px-4 py-2.5 font-semibold">
                    Người mượn / Thiết bị
                  </th>
                  <th className="px-4 py-2.5 font-semibold">Hạn trả</th>
                  <th className="px-4 py-2.5 font-semibold">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {rows.map((loan) => (
                  <tr key={loan.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <Link
                        className="font-semibold text-[#2563EB] hover:underline"
                        href={`/muon-tra?id=${loan.id}`}
                      >
                        {loan.code}
                      </Link>
                    </td>
                    <td className="max-w-[240px] px-4 py-3">
                      <span className="block font-medium text-[#1E293B]">
                        {loan.borrower}
                      </span>
                      <span className="block truncate text-xs text-[#64748B]">
                        {loan.devices || "Chưa có mô tả thiết bị"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[#475569]">
                      {loan.dueDate
                        ? dateFmt.format(new Date(loan.dueDate))
                        : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        dot
                        variant={
                          loan.attention === "OVERDUE"
                            ? "destructive"
                            : loan.attention === "DUE_SOON"
                              ? "warning"
                              : "info"
                        }
                      >
                        {loan.attention === "OVERDUE"
                          ? "Quá hạn"
                          : loan.attention === "DUE_SOON"
                            ? "Sắp đến hạn"
                            : "Đang mượn"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            className="border-0 py-8"
            title="Không có phiếu mượn cần theo dõi"
          />
        )}
      </CardContent>
    </Card>
  );
}

function RepairPanel({
  rows,
}: {
  rows: NonNullable<DashboardSummary["repairs"]>;
}) {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Thiết bị đang sửa chữa</CardTitle>
          <CardDescription>
            Theo dõi tiến độ và hạn hoàn thành dự kiến
          </CardDescription>
        </div>
        <Link
          href="/sua-chua"
          className="text-xs font-medium text-[#2563EB] hover:underline"
        >
          Xem tất cả
        </Link>
      </CardHeader>
      <CardContent className="p-0">
        {rows.length ? (
          <div className="divide-y divide-[#E2E8F0]">
            {rows.map((repair) => (
              <Link
                href={`/sua-chua?id=${repair.id}`}
                key={repair.id}
                className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-slate-50"
              >
                <span
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                    repair.overdue
                      ? "bg-red-50 text-red-600"
                      : "bg-amber-50 text-amber-600",
                  )}
                >
                  <Wrench className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <strong className="text-sm font-semibold text-[#1E293B]">
                      {repair.code}
                    </strong>
                    {repair.overdue && (
                      <Badge variant="destructive" dot>
                        Sửa quá lâu
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[#64748B]">
                    {repair.asset} · {repair.responsible}
                  </p>
                </div>
                <div className="text-right text-xs text-[#64748B]">
                  {repair.expectedCompletionAt
                    ? dateFmt.format(new Date(repair.expectedCompletionAt))
                    : "Chưa hẹn"}
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            className="border-0 py-8"
            title="Không có thiết bị đang sửa chữa"
          />
        )}
      </CardContent>
    </Card>
  );
}
