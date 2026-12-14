import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset transition-colors whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "bg-blue-50 text-blue-700 ring-blue-200/80",
        info: "bg-blue-50 text-blue-700 ring-blue-200/80",
        secondary: "bg-slate-100 text-slate-700 ring-slate-200",
        neutral: "bg-slate-100 text-slate-600 ring-slate-200",
        destructive: "bg-red-50 text-red-700 ring-red-200/80",
        success: "bg-emerald-50 text-emerald-700 ring-emerald-200/80",
        warning: "bg-amber-50 text-amber-700 ring-amber-200/80",
        outline: "bg-white text-slate-700 ring-slate-200",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

const DOT_COLORS: Record<string, string> = {
  default: "bg-blue-500",
  info: "bg-blue-500",
  secondary: "bg-slate-500",
  neutral: "bg-slate-400",
  destructive: "bg-red-500",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  outline: "bg-slate-400",
};

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

function Badge({
  className,
  variant = "default",
  dot = false,
  children,
  ...props
}: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot && (
        <span
          className={cn(
            "h-1.5 w-1.5 shrink-0 rounded-full",
            DOT_COLORS[variant ?? "default"] ?? "bg-slate-400",
          )}
        />
      )}
      {children}
    </span>
  );
}

export { Badge, badgeVariants };
