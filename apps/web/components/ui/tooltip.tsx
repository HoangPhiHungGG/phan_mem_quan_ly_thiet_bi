"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export function Tooltip({
  label,
  side = "right",
  enabled = true,
  children,
}: {
  label: string;
  side?: "top" | "right" | "bottom" | "left";
  enabled?: boolean;
  children: React.ReactNode;
}) {
  if (!enabled) return <>{children}</>;
  const positionClass =
    side === "right"
      ? "left-full top-1/2 ml-2.5 -translate-y-1/2"
      : side === "left"
        ? "right-full top-1/2 mr-2.5 -translate-y-1/2"
        : side === "bottom"
          ? "left-1/2 top-full mt-2 -translate-x-1/2"
          : "bottom-full left-1/2 mb-2 -translate-x-1/2";

  return (
    <div className="group/tooltip relative inline-flex">
      {children}
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none fixed-none absolute z-50 hidden whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white shadow-md group-hover/tooltip:block group-focus-within/tooltip:block",
          positionClass,
        )}
      >
        {label}
      </span>
    </div>
  );
}
