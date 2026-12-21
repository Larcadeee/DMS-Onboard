"use client";

import type { ComponentPropsWithRef } from "react";
import Link from "next/link";
import { cn } from "./cn";
import { Spinner } from "./Feedback";

const variants = {
  primary: "border border-brand bg-brand text-white hover:border-brand-dark hover:bg-brand-dark",
  secondary: "border border-line-strong bg-surface text-ink-soft hover:border-faint hover:bg-canvas hover:text-ink",
  danger: "border border-danger bg-danger text-white hover:opacity-90",
  ghost: "border border-transparent text-muted hover:bg-canvas hover:text-ink",
  "danger-ghost": "border border-transparent text-danger hover:bg-danger-soft",
} as const;

export type ButtonVariant = keyof typeof variants;
export type ButtonSize = "sm" | "md";

/** Shared button styling — use for <Link>s that must look like buttons. */
export function buttonClassName(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string): string {
  return cn(
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-medium transition-colors disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
    size === "sm" ? "h-10 px-3 text-xs" : "h-11 px-4 text-sm",
    variants[variant],
    className
  );
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  loading = false,
  children,
  disabled,
  ...props
}: ComponentPropsWithRef<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClassName(variant, size, className)}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

/** Shared icon-only action button styling. */
export function iconButtonClassName(variant: ButtonVariant = "ghost", size: ButtonSize = "sm", className?: string): string {
  return cn(
    "inline-flex shrink-0 items-center justify-center rounded-md transition-colors disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
    size === "sm" ? "h-8 w-8" : "h-9 w-9",
    variants[variant],
    className
  );
}

/** Shared icon-only action button with consistent sizing, hover state, tooltip, and aria-label. */
export function IconButton({
  label,
  variant = "ghost",
  size = "sm",
  className,
  children,
  title,
  ...props
}: ComponentPropsWithRef<"button"> & {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button
      type="button"
      title={title ?? label}
      aria-label={label}
      {...props}
      className={iconButtonClassName(variant, size, className)}
    >
      {children}
    </button>
  );
}

/** Icon-only navigation action that matches IconButton styling and accessibility. */
export function IconLink({
  label,
  variant = "ghost",
  size = "sm",
  className,
  children,
  title,
  ...props
}: ComponentPropsWithRef<typeof Link> & {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <Link
      title={title ?? label}
      aria-label={label}
      {...props}
      className={iconButtonClassName(variant, size, className)}
    >
      {children}
    </Link>
  );
}
