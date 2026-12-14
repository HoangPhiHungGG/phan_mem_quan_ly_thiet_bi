"use client";

import { ChevronRight } from "lucide-react";
import { Button } from "./button";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick?: () => void;
    href?: string;
    variant?: "default" | "outline" | "secondary" | "ghost";
  };
  actions?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}

export function PageHeader({
  title,
  description,
  action,
  actions,
  className,
  children,
}: PageHeaderProps) {
  return (
    <div className={cn("mb-6", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[#1E293B] sm:text-2xl">
            {title}
          </h1>
          {description && (
            <p className="mt-1.5 text-sm leading-6 text-[#64748B]">{description}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          {action && (
            <Button
              variant={action.variant ?? "default"}
              size="sm"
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
      </div>

      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
