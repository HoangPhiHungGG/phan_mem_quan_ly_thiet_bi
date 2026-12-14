"use client";

import { memo, useMemo, useState } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

const numFmt = new Intl.NumberFormat("vi-VN");

export type GroupDistItem = {
  key?: string;
  name: string;
  count: number;
};

export type StatusDistItem = {
  key: string;
  label: string;
  count: number;
};

export type AllocationPoint = {
  key: string;
  label: string;
  issue: number;
  recovery: number;
  loan: number;
};

const STATUS_META: Record<string, { color: string; bg: string }> = {
  DANG_SU_DUNG: { color: "#2563EB", bg: "bg-blue-500" },
  CHUA_SU_DUNG: { color: "#10B981", bg: "bg-emerald-500" },
  DANG_SUA_CHUA: { color: "#F59E0B", bg: "bg-amber-500" },
  DANG_BAO_TRI: { color: "#8B5CF6", bg: "bg-violet-500" },
  HONG: { color: "#EF4444", bg: "bg-red-500" },
  THANH_LY: { color: "#94A3B8", bg: "bg-slate-400" },
};

const GROUP_COLORS = [
  "#2563EB",
  "#3B82F6",
  "#0EA5E9",
  "#06B6D4",
  "#10B981",
  "#6366F1",
  "#8B5CF6",
];

/**
 * Biểu đồ cột theo 7 nhóm thiết bị IT có tooltip khi rê chuột.
 */
export const DeviceGroupsChart = memo(function DeviceGroupsChart({
  rows,
}: {
  rows: GroupDistItem[];
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const total = useMemo(
    () => rows.reduce((sum, item) => sum + item.count, 0),
    [rows],
  );
  const max = useMemo(
    () => Math.max(1, ...rows.map((item) => item.count)),
    [rows],
  );

  if (!rows.length) {
    return (
      <EmptyState
        className="border-0 py-10"
        title="Chưa có dữ liệu nhóm thiết bị"
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative h-64 w-full pt-6">
        <div className="pointer-events-none absolute inset-x-0 bottom-8 top-6 flex flex-col justify-between">
          {[1, 0.75, 0.5, 0.25, 0].map((tick) => (
            <div
              key={tick}
              className="flex items-center gap-2 border-b border-dashed border-slate-200/80 pb-0.5 text-[10px] text-[#94A3B8]"
            >
              <span className="w-7 text-right">
                {Math.round(max * tick)}
              </span>
            </div>
          ))}
        </div>

        <div className="relative z-10 flex h-full items-end gap-2 pl-9 pr-2 pb-8 pt-6 sm:gap-4">
          {rows.map((row, idx) => {
            const pct = total > 0 ? Math.round((row.count / total) * 100) : 0;
            const heightPct = max > 0 ? (row.count / max) * 100 : 0;
            const isHovered = hovered === idx;
            return (
              <div
                key={row.key ?? row.name}
                className="group relative flex h-full flex-1 flex-col items-center justify-end"
                onMouseEnter={() => setHovered(idx)}
                onMouseLeave={() => setHovered(null)}
              >
                {isHovered && (
                  <div className="pointer-events-none absolute -top-2 z-20 -translate-y-full whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-lg">
                    <p className="font-semibold">{row.name}</p>
                    <p className="text-slate-300">
                      {numFmt.format(row.count)} thiết bị ({pct}%)
                    </p>
                  </div>
                )}

                <span className="mb-1 text-[11px] font-semibold text-[#1E293B]">
                  {numFmt.format(row.count)}
                </span>

                <div className="flex h-full w-full max-w-[44px] items-end justify-center">
                  <div
                    className="w-full rounded-t-lg transition-all duration-200"
                    style={{
                      height: `${row.count > 0 ? Math.max(6, heightPct) : 2}%`,
                      backgroundColor:
                        row.count > 0
                          ? GROUP_COLORS[idx % GROUP_COLORS.length]
                          : "#E2E8F0",
                      opacity: hovered === null || isHovered ? 1 : 0.55,
                    }}
                  />
                </div>

                <span
                  title={row.name}
                  className="absolute -bottom-7 w-full truncate text-center text-[11px] font-medium text-[#64748B]"
                >
                  {row.name.replace(" (Máy tính để bàn)", "")}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#E2E8F0] pt-3 text-xs text-[#64748B]">
        {rows.map((row, idx) => (
          <div key={row.key ?? row.name} className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-sm"
              style={{
                backgroundColor: GROUP_COLORS[idx % GROUP_COLORS.length],
              }}
            />
            <span>{row.name.replace(" (Máy tính để bàn)", "")}:</span>
            <strong className="text-[#1E293B]">
              {numFmt.format(row.count)}
            </strong>
          </div>
        ))}
      </div>
    </div>
  );
});

/**
 * Biểu đồ tỷ lệ trạng thái thiết bị dạng SVG Donut có tooltip.
 */
export const StatusDonutChart = memo(function StatusDonutChart({
  rows,
}: {
  rows: StatusDistItem[];
}) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const total = useMemo(
    () => rows.reduce((sum, row) => sum + row.count, 0),
    [rows],
  );

  const segments = useMemo(() => {
    const radius = 64;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    return rows
      .filter((row) => row.count > 0)
      .map((row) => {
        const ratio = total > 0 ? row.count / total : 0;
        const length = ratio * circumference;
        const seg = {
          ...row,
          color: STATUS_META[row.key]?.color ?? "#64748B",
          length,
          offset,
          pct: Math.round(ratio * 100),
          circumference,
        };
        offset += length;
        return seg;
      });
  }, [rows, total]);

  const activeSegment = segments.find((s) => s.key === hoveredKey);

  return (
    <div className="grid gap-6 sm:grid-cols-[200px_1fr] sm:items-center">
      <div className="relative mx-auto flex h-44 w-44 items-center justify-center">
        <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
          <circle
            cx="80"
            cy="80"
            r="64"
            fill="none"
            stroke="#F1F5F9"
            strokeWidth="22"
          />
          {segments.map((seg) => {
            const isHovered = hoveredKey === seg.key;
            return (
              <circle
                key={seg.key}
                cx="80"
                cy="80"
                r="64"
                fill="none"
                stroke={seg.color}
                strokeWidth={isHovered ? "25" : "22"}
                strokeDasharray={`${seg.length} ${seg.circumference}`}
                strokeDashoffset={-seg.offset}
                className="cursor-pointer transition-all duration-150"
                style={{
                  opacity: hoveredKey === null || isHovered ? 1 : 0.45,
                }}
                onMouseEnter={() => setHoveredKey(seg.key)}
                onMouseLeave={() => setHoveredKey(null)}
              />
            );
          })}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <strong className="text-2xl font-bold text-[#1E293B]">
            {activeSegment
              ? numFmt.format(activeSegment.count)
              : numFmt.format(total)}
          </strong>
          <span className="max-w-[96px] truncate text-[11px] font-medium text-[#64748B]">
            {activeSegment
              ? `${activeSegment.label} (${activeSegment.pct}%)`
              : "Tổng thiết bị"}
          </span>
        </div>
      </div>

      <div className="space-y-2.5">
        {rows.map((row) => {
          const pct = total > 0 ? Math.round((row.count / total) * 100) : 0;
          const color = STATUS_META[row.key]?.color ?? "#64748B";
          const isHovered = hoveredKey === row.key;
          return (
            <div
              key={row.key}
              onMouseEnter={() => setHoveredKey(row.key)}
              onMouseLeave={() => setHoveredKey(null)}
              className={cn(
                "flex items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-sm transition-colors",
                isHovered ? "bg-slate-50" : "",
              )}
            >
              <span className="flex min-w-0 items-center gap-2 text-[#475569]">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: color }}
                />
                <span className="truncate">{row.label}</span>
              </span>
              <span className="flex items-center gap-2 whitespace-nowrap">
                <strong className="text-[#1E293B]">
                  {numFmt.format(row.count)}
                </strong>
                <span className="w-9 text-right text-xs text-[#94A3B8]">
                  {pct}%
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
});

/**
 * Biểu đồ thiết bị theo phòng ban dạng thanh ngang có tooltip.
 */
export const DepartmentBarsChart = memo(function DepartmentBarsChart({
  rows,
}: {
  rows: GroupDistItem[];
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const total = useMemo(
    () => rows.reduce((sum, row) => sum + row.count, 0),
    [rows],
  );
  const max = useMemo(
    () => Math.max(1, ...rows.map((row) => row.count)),
    [rows],
  );

  if (!rows.length) {
    return (
      <EmptyState
        className="border-0 py-10"
        title="Chưa có thiết bị phân bổ tại phòng ban"
      />
    );
  }

  return (
    <div className="space-y-3.5">
      {rows.map((row, idx) => {
        const pct = total > 0 ? Math.round((row.count / total) * 100) : 0;
        const barWidth = Math.max(4, (row.count / max) * 100);
        const isHovered = hoveredIdx === idx;
        return (
          <div
            key={row.key ?? row.name}
            onMouseEnter={() => setHoveredIdx(idx)}
            onMouseLeave={() => setHoveredIdx(null)}
            className="relative rounded-lg px-2 py-1 transition-colors hover:bg-slate-50"
          >
            <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
              <span className="truncate font-medium text-[#334155]">
                {row.name}
              </span>
              <span className="flex items-center gap-2 whitespace-nowrap text-xs">
                <strong className="text-sm text-[#1E293B]">
                  {numFmt.format(row.count)}
                </strong>
                <span className="text-[#94A3B8]">({pct}%)</span>
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#2563EB] transition-all duration-200"
                style={{
                  width: `${barWidth}%`,
                  opacity: hoveredIdx === null || isHovered ? 1 : 0.6,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
});

/**
 * Biểu đồ thống kê cấp phát / thu hồi / mượn trả theo 6 tháng gần nhất.
 */
export const AllocationTrendChart = memo(function AllocationTrendChart({
  points,
}: {
  points: AllocationPoint[];
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const max = useMemo(
    () =>
      Math.max(
        1,
        ...points.flatMap((p) => [p.issue, p.recovery, p.loan]),
      ),
    [points],
  );

  if (!points.length) {
    return (
      <EmptyState
        className="border-0 py-10"
        title="Chưa có dữ liệu cấp phát theo thời gian"
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative h-60 w-full pt-6">
        <div className="pointer-events-none absolute inset-x-0 bottom-7 top-6 flex flex-col justify-between">
          {[1, 0.5, 0].map((tick) => (
            <div
              key={tick}
              className="flex items-center gap-2 border-b border-dashed border-slate-200/80 text-[10px] text-[#94A3B8]"
            >
              <span className="w-6 text-right">{Math.round(max * tick)}</span>
            </div>
          ))}
        </div>

        <div className="relative z-10 flex h-full items-end gap-2 pl-8 pr-2 pb-7 pt-6 sm:gap-4">
          {points.map((point, idx) => {
            const isHovered = hovered === idx;
            return (
              <div
                key={point.key}
                className="relative flex h-full flex-1 items-end justify-center gap-1"
                onMouseEnter={() => setHovered(idx)}
                onMouseLeave={() => setHovered(null)}
              >
                {isHovered && (
                  <div className="pointer-events-none absolute -top-2 z-20 -translate-y-full whitespace-nowrap rounded-lg bg-slate-900 px-3 py-2 text-xs text-white shadow-lg">
                    <p className="mb-1 font-semibold">{point.label}</p>
                    <p className="text-blue-300">
                      Cấp phát: {numFmt.format(point.issue)} phiếu
                    </p>
                    <p className="text-emerald-300">
                      Thu hồi: {numFmt.format(point.recovery)} phiếu
                    </p>
                    <p className="text-violet-300">
                      Cho mượn: {numFmt.format(point.loan)} phiếu
                    </p>
                  </div>
                )}

                <div
                  className="w-3 rounded-t bg-[#2563EB] transition-all sm:w-4"
                  style={{
                    height: `${point.issue > 0 ? Math.max(6, (point.issue / max) * 100) : 2}%`,
                    opacity: hovered === null || isHovered ? 1 : 0.5,
                  }}
                />
                <div
                  className="w-3 rounded-t bg-emerald-500 transition-all sm:w-4"
                  style={{
                    height: `${point.recovery > 0 ? Math.max(6, (point.recovery / max) * 100) : 2}%`,
                    opacity: hovered === null || isHovered ? 1 : 0.5,
                  }}
                />
                <div
                  className="w-3 rounded-t bg-violet-500 transition-all sm:w-4"
                  style={{
                    height: `${point.loan > 0 ? Math.max(6, (point.loan / max) * 100) : 2}%`,
                    opacity: hovered === null || isHovered ? 1 : 0.5,
                  }}
                />

                <span className="absolute -bottom-6 text-[11px] font-medium text-[#64748B]">
                  {point.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-5 border-t border-[#E2E8F0] pt-3 text-xs text-[#64748B]">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#2563EB]" />
          Phiếu cấp phát
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
          Phiếu thu hồi
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-violet-500" />
          Phiếu cho mượn
        </span>
      </div>
    </div>
  );
});
