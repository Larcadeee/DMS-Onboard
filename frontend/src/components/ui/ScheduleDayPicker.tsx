"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "./cn";
import { IconButton } from "./Button";
import { Icon } from "./Icon";

/**
 * Shared calendar-style picker for training days. Replaces free-text
 * "scheduled days" inputs so scheduling always opens an interactive
 * calendar, per the application's action conventions.
 */
export function ScheduleDayPicker({
  value,
  onChange,
  maxDays = 13,
  label = "Choose scheduled training days",
  disabled = false,
}: {
  value: number[];
  onChange: (days: number[]) => void;
  maxDays?: number;
  label?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const days = Array.from({ length: maxDays }, (_, index) => index + 1);
  const selected = [...value].sort((a, b) => a - b);

  function toggle(day: number) {
    onChange(
      selected.includes(day)
        ? selected.filter((item) => item !== day)
        : [...selected, day].sort((a, b) => a - b)
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <div className="flex flex-wrap items-center gap-2">
        <IconButton
          label={label}
          variant="secondary"
          aria-haspopup="dialog"
          aria-expanded={open}
          disabled={disabled}
          onClick={() => setOpen((current) => !current)}
        >
          <Icon name="schedule" className="h-4 w-4" />
        </IconButton>
        <span className="text-xs text-muted">
          {selected.length > 0
            ? selected.map((day) => `Day ${day}`).join(", ")
            : "No training days selected"}
        </span>
      </div>

      {open && (
        <div
          role="dialog"
          aria-label="Scheduled training days"
          className="absolute z-40 mt-2 w-64 rounded-lg border border-line bg-surface p-3 shadow-popover"
        >
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
            Training days
          </p>
          <div className="grid grid-cols-7 gap-1">
            {days.map((day) => {
              const isSelected = selected.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={`Training day ${day}`}
                  onClick={() => toggle(day)}
                  className={cn(
                    "h-8 w-8 rounded-md text-xs font-medium tabular-nums transition-colors",
                    isSelected
                      ? "bg-brand text-white hover:bg-brand-dark"
                      : "bg-canvas text-ink-soft hover:bg-brand-soft hover:text-brand-dark"
                  )}
                >
                  {day}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between">
            <button
              type="button"
              className="text-xs text-muted transition-colors hover:text-ink"
              onClick={() => onChange([])}
            >
              Clear all
            </button>
            <button
              type="button"
              className="text-xs font-semibold text-brand-dark hover:underline"
              onClick={() => setOpen(false)}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
