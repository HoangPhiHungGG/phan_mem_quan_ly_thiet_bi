"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

const baseControl =
  "w-full rounded-xl border border-[#DCE3ED] bg-white px-3 text-sm text-[#1E293B] shadow-[0_1px_2px_rgba(15,23,42,0.025)] placeholder:text-slate-400 transition-[border-color,box-shadow,background-color] focus-visible:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500";

const inputHeight = "h-9";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & {
    label?: string;
    error?: string;
    hint?: string;
    wrapperClassName?: string;
  }
>(({ label, error, hint, className, wrapperClassName, ...props }, ref) => {
  return (
    <label className={cn("block text-sm font-medium text-[#1E293B]", wrapperClassName)}>
      {label && <span className="mb-1.5 block">{label}</span>}
      <input
        ref={ref}
        className={cn(
          baseControl,
          inputHeight,
          error && "border-red-400 focus-visible:border-red-500 focus-visible:ring-red-500/20",
          className,
        )}
        aria-invalid={error ? true : undefined}
        {...props}
      />
      {error && <span className="mt-1 block text-xs font-normal text-red-600">{error}</span>}
      {!error && hint && (
        <span className="mt-1 block text-xs font-normal text-[#64748B]">{hint}</span>
      )}
    </label>
  );
});
Input.displayName = "Input";

export const DatePicker = React.forwardRef<
  HTMLInputElement,
  Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & {
    label?: string;
    error?: string;
    hint?: string;
    wrapperClassName?: string;
  }
>((props, ref) => <Input ref={ref} type="date" {...props} />);
DatePicker.displayName = "DatePicker";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
    label?: string;
    error?: string;
    hint?: string;
    wrapperClassName?: string;
  }
>(({ label, error, hint, className, wrapperClassName, rows = 3, ...props }, ref) => {
  return (
    <label className={cn("block text-sm font-medium text-[#1E293B]", wrapperClassName)}>
      {label && <span className="mb-1.5 block">{label}</span>}
      <textarea
        ref={ref}
        rows={rows}
        className={cn(
          baseControl,
          "py-2",
          error && "border-red-400 focus-visible:border-red-500 focus-visible:ring-red-500/20",
          className,
        )}
        aria-invalid={error ? true : undefined}
        {...props}
      />
      {error && <span className="mt-1 block text-xs font-normal text-red-600">{error}</span>}
      {!error && hint && (
        <span className="mt-1 block text-xs font-normal text-[#64748B]">{hint}</span>
      )}
    </label>
  );
});
Textarea.displayName = "Textarea";

export type SelectOption = { value: string; label: string };

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement> & {
    label?: string;
    options: SelectOption[];
    placeholder?: string;
    error?: string;
    hint?: string;
    wrapperClassName?: string;
  }
>(
  (
    { label, options, placeholder, error, hint, className, wrapperClassName, ...props },
    ref,
  ) => {
    return (
      <label className={cn("block text-sm font-medium text-[#1E293B]", wrapperClassName)}>
        {label && <span className="mb-1.5 block">{label}</span>}
        <select
          ref={ref}
          className={cn(
            baseControl,
            inputHeight,
            error &&
              "border-red-400 focus-visible:border-red-500 focus-visible:ring-red-500/20",
            className,
          )}
          aria-invalid={error ? true : undefined}
          {...props}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {error && <span className="mt-1 block text-xs font-normal text-red-600">{error}</span>}
        {!error && hint && (
          <span className="mt-1 block text-xs font-normal text-[#64748B]">{hint}</span>
        )}
      </label>
    );
  },
);
Select.displayName = "Select";

export function Checkbox({
  label,
  description,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  description?: string;
}) {
  return (
    <label className={cn("inline-flex cursor-pointer items-start gap-2.5 text-sm", className)}>
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/25"
        {...props}
      />
      {(label || description) && (
        <span className="leading-snug">
          {label && <span className="block font-medium text-[#1E293B]">{label}</span>}
          {description && (
            <span className="block text-xs text-[#64748B]">{description}</span>
          )}
        </span>
      )}
    </label>
  );
}

export function Radio({
  label,
  description,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  description?: string;
}) {
  return (
    <label className={cn("inline-flex cursor-pointer items-start gap-2.5 text-sm", className)}>
      <input
        type="radio"
        className="mt-0.5 h-4 w-4 border-[#CBD5E1] text-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/25"
        {...props}
      />
      {(label || description) && (
        <span className="leading-snug">
          {label && <span className="block font-medium text-[#1E293B]">{label}</span>}
          {description && (
            <span className="block text-xs text-[#64748B]">{description}</span>
          )}
        </span>
      )}
    </label>
  );
}
