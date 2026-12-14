"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./button";
import { cn } from "@/lib/utils";

export function Pagination({
  page,
  totalPages,
  total,
  limit,
  onLimitChange,
  onChange,
  pageSizes = [10, 20, 50, 100],
  className,
}: {
  page: number;
  totalPages: number;
  total?: number;
  limit?: number;
  onLimitChange?: (limit: number) => void;
  onChange: (page: number) => void;
  pageSizes?: number[];
  className?: string;
}) {
  if (totalPages <= 1 && !onLimitChange && typeof total !== "number") return null;

  const pages: (number | "ellipsis")[] = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i += 1) pages.push(i);
  } else {
    pages.push(1);
    if (page > 3) pages.push("ellipsis");
    for (
      let i = Math.max(2, page - 1);
      i <= Math.min(totalPages - 1, page + 1);
      i += 1
    ) {
      pages.push(i);
    }
    if (page < totalPages - 2) pages.push("ellipsis");
    pages.push(totalPages);
  }

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 pt-2 text-sm",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B]">
        {typeof total === "number" && (
          <span>
            Tổng <strong className="text-[#1E293B]">{total.toLocaleString("vi-VN")}</strong>{" "}
            bản ghi
          </span>
        )}
        {onLimitChange && typeof limit === "number" && (
          <label className="inline-flex items-center gap-1.5">
            <span>Hiển thị</span>
            <select
              value={limit}
              onChange={(e) => onLimitChange(Number(e.target.value))}
              className="h-8 rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs font-medium text-[#1E293B] focus:border-[#2563EB] focus:outline-none"
            >
              {pageSizes.map((size) => (
                <option key={size} value={size}>
                  {size} dòng
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => onChange(page - 1)}
            aria-label="Trang trước"
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Trước</span>
          </Button>
          {pages.map((entry, idx) =>
            entry === "ellipsis" ? (
              <span key={`e-${idx}`} className="px-2 text-xs text-[#64748B]">
                ...
              </span>
            ) : (
              <button
                key={entry}
                type="button"
                onClick={() => onChange(entry)}
                className={cn(
                  "flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-medium transition-colors",
                  entry === page
                    ? "bg-[#2563EB] text-white"
                    : "border border-[#E2E8F0] bg-white text-[#1E293B] hover:bg-slate-50",
                )}
              >
                {entry}
              </button>
            ),
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => onChange(page + 1)}
            aria-label="Trang sau"
          >
            <span className="hidden sm:inline">Sau</span>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
