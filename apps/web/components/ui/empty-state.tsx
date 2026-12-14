"use client";

import { AlertTriangle, ChevronRight, PackageIcon, RefreshCw } from "lucide-react";
import { Button } from "./button";
import { cn } from "@/lib/utils";

type EmptyStateVariant = "default" | "notImplemented";

interface EmptyStateProps {
  variant?: EmptyStateVariant;
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick?: () => void;
    href?: string;
  };
  className?: string;
}

export function EmptyState({
  variant = "default",
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  const showNotImplemented = variant === "notImplemented";

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-[#E2E8F0] bg-white p-8 text-center",
        className,
      )}
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-[#64748B]">
        {icon ?? <PackageIcon className="h-6 w-6" />}
      </div>

      <h3 className="text-sm font-semibold text-[#1E293B]">{title}</h3>

      {description && (
        <p className="mt-1 max-w-md text-xs text-[#64748B]">{description}</p>
      )}

      {showNotImplemented && (
        <p className="mt-2 text-xs text-[#64748B]">
          Chức năng này sẽ được triển khai trong các bước tiếp theo.
        </p>
      )}

      {action && (
        <Button
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={action.onClick}
          asChild={!!action.href}
        >
          {action.href ? (
            <a href={action.href} className="flex items-center gap-1">
              {action.label}
              <ChevronRight className="h-3.5 w-3.5" />
            </a>
          ) : (
            action.label
          )}
        </Button>
      )}
    </div>
  );
}

export function ErrorState({
  title = "Không thể tải dữ liệu",
  description = "Đã xảy ra lỗi khi kết nối máy chủ. Vui lòng thử lại.",
  onRetry,
  className,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50/40 p-8 text-center",
        className,
      )}
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h3 className="text-sm font-semibold text-[#1E293B]">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-[#64748B]">{description}</p>
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={onRetry}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Thử lại
        </Button>
      )}
    </div>
  );
}
