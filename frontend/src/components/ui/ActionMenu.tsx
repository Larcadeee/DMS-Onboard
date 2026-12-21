"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "./cn";
import { IconButton } from "./Button";
import { Icon, type IconName } from "./Icon";

export interface ActionMenuItem {
  label: string;
  icon?: IconName;
  onSelect: () => void;
  tone?: "default" | "danger";
  disabled?: boolean;
  hidden?: boolean;
}

const MENU_WIDTH = 208;
const VIEWPORT_GAP = 8;

/**
 * Shared three-dot action menu. Renders its menu in a portal with fixed
 * positioning so it is not clipped by table overflow containers.
 */
export function ActionMenu({
  items,
  label = "More actions",
  align = "end",
  size = "sm",
  className,
}: {
  items: ActionMenuItem[];
  label?: string;
  align?: "start" | "end";
  size?: "sm" | "md";
  className?: string;
}) {
  const visibleItems = items.filter((item) => !item.hidden);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const focusFirstRef = useRef(false);
  const menuId = useId();

  useEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }

    function place() {
      const trigger = triggerRef.current;
      if (!trigger) return;

      const rect = trigger.getBoundingClientRect();
      const menuHeight = menuRef.current?.offsetHeight ?? visibleItems.length * 36 + 8;
      const below = rect.bottom + 6;
      const above = rect.top - 6 - menuHeight;
      const top = below + menuHeight > window.innerHeight - VIEWPORT_GAP && above >= VIEWPORT_GAP ? above : Math.min(below, window.innerHeight - menuHeight - VIEWPORT_GAP);
      const rawLeft = align === "end" ? rect.right - MENU_WIDTH : rect.left;
      const left = Math.min(Math.max(VIEWPORT_GAP, rawLeft), window.innerWidth - MENU_WIDTH - VIEWPORT_GAP);

      setPosition({ top: Math.max(VIEWPORT_GAP, top), left });
    }

    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, align, visibleItems.length]);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !position || !focusFirstRef.current) return;
    focusFirstRef.current = false;
    const first = menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)');
    first?.focus();
  }, [open, position]);

  if (visibleItems.length === 0) return null;

  function focusItem(direction: 1 | -1) {
    const nodes = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? []);
    if (nodes.length === 0) return;
    const index = nodes.indexOf(document.activeElement as HTMLButtonElement);
    const next = direction === 1
      ? (index + 1) % nodes.length
      : (index - 1 + nodes.length) % nodes.length;
    nodes[next]?.focus();
  }

  return (
    <>
      <IconButton
        ref={triggerRef}
        label={label}
        size={size}
        className={className}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            focusFirstRef.current = true;
            setOpen(true);
          }
        }}
      >
        <Icon name="moreVertical" className="h-4 w-4" />
      </IconButton>

      {open && typeof document !== "undefined" && createPortal(
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={label}
          className="fixed z-50 rounded-lg border border-line bg-surface p-1 shadow-popover"
          style={{
            top: position?.top ?? -9999,
            left: position?.left ?? -9999,
            width: MENU_WIDTH,
            visibility: position ? "visible" : "hidden",
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              focusItem(1);
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              focusItem(-1);
            } else if (event.key === "Home") {
              event.preventDefault();
              menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus();
            } else if (event.key === "End") {
              event.preventDefault();
              const nodes = menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)');
              nodes?.[nodes.length - 1]?.focus();
            } else if (event.key === "Tab") {
              setOpen(false);
            }
          }}
        >
          {visibleItems.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className={cn(
                "flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors disabled:pointer-events-none disabled:opacity-50",
                item.tone === "danger"
                  ? "text-danger hover:bg-danger-soft focus-visible:bg-danger-soft"
                  : "text-ink-soft hover:bg-canvas hover:text-ink focus-visible:bg-canvas"
              )}
            >
              {item.icon && <Icon name={item.icon} className="h-4 w-4 shrink-0" />}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </div>,
        document.body
      )}
    </>
  );
}
