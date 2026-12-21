"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { api, apiRequest } from "@/lib/api/client";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/components/ui/cn";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Feedback";

interface Notification {
  id: number;
  title: string;
  message: string | null;
  type: string;
  link?: string | null;
  read_at?: string | null;
  created_at: string;
}

interface NotificationPage {
  data: Notification[];
}

export function NotificationPopover({
  unreadCount,
  onUnreadCountChange,
}: {
  unreadCount: number;
  onUnreadCountChange: (count: number) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const popoverRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const requestInFlight = useRef(false);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (buttonRef.current && !buttonRef.current.contains(event.target as Node)) {
        if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
          setOpen(false);
        }
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const fetchNotifications = useCallback(async () => {
    if (requestInFlight.current) return;

    requestInFlight.current = true;
    setLoading(true);
    setError("");

    const controller = new AbortController();
    controllerRef.current = controller;
    let timedOut = false;
    const timeout = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 15_000);

    try {
      const result = await apiRequest(
        "/api/v1/notifications?per_page=10",
        { signal: controller.signal }
      ) as { notifications?: NotificationPage; unread_count?: number };

      if (!Array.isArray(result.notifications?.data)) {
        throw new Error("The notification response was invalid. Please try again.");
      }

      setNotifications(result.notifications.data);
      if (typeof result.unread_count === "number") {
        onUnreadCountChange(result.unread_count);
      }
    } catch (err) {
      if (timedOut) {
        setError("Notifications took too long to load. Check your connection and retry.");
      } else if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : "Unable to load notifications.");
      }
    } finally {
      window.clearTimeout(timeout);
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        requestInFlight.current = false;
        setLoading(false);
      }
    }
  }, [onUnreadCountChange]);

  useEffect(() => {
    if (open) {
      void fetchNotifications();
    }
  }, [open, fetchNotifications]);

  useEffect(() => () => {
    const controller = controllerRef.current;
    controllerRef.current = null;
    requestInFlight.current = false;
    controller?.abort();
  }, []);

  const markAsRead = async (id: number) => {
    try {
      await api.post(`/api/v1/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n))
      );
      onUnreadCountChange(Math.max(0, unreadCount - 1));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update notification.");
    }
  };

  const handleNotificationClick = (notification: Notification) => {
    if (!notification.read_at) {
      markAsRead(notification.id);
    }
    setOpen(false);
    if (notification.link) {
      router.push(notification.link);
    }
  };

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="relative rounded-md p-2 text-muted transition-colors hover:bg-canvas hover:text-ink"
        aria-label={open ? "Close notifications" : "Open notifications"}
        aria-expanded={open}
        aria-haspopup="menu"
        title="Notifications"
      >
        <Icon name="notifications" className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          ref={popoverRef}
          className={cn(
            "dialog-panel absolute right-0 z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-lg border border-line bg-surface py-1 shadow-popover"
          )}
          role="menu"
        >
          <div className="border-b border-line px-4 py-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink">Notifications</h3>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    router.push("/notifications");
                  }}
                  className="text-xs text-brand hover:underline"
                >
                  View all
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div className="px-4 py-6 text-center text-sm text-muted">
              <div className="flex items-center justify-center gap-2">
                <Spinner className="h-4 w-4 text-brand" />
                Loading notifications...
              </div>
            </div>
          ) : error ? (
            <div className="px-4 py-5 text-center" role="alert">
              <p className="text-sm text-danger">{error}</p>
              <button
                type="button"
                onClick={() => void fetchNotifications()}
                className="mt-3 text-xs font-medium text-brand hover:underline"
              >
                Retry
              </button>
            </div>
          ) : notifications.length === 0 ? (
            <div className="px-4 py-6 text-center text-sm text-muted">
              No notifications
            </div>
          ) : (
            <div className="max-h-96 overflow-y-auto">
              {notifications.map((notification) => (
                <button
                  key={notification.id}
                  type="button"
                  onClick={() => handleNotificationClick(notification)}
                  className={cn(
                    "w-full px-4 py-3 text-left transition-colors hover:bg-canvas",
                    !notification.read_at && "bg-brand/[0.03]"
                  )}
                  role="menuitem"
                >
                  <div className="flex items-start gap-3">
                    <div className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white",
                      notification.type === "training" && "bg-accent",
                      notification.type === "assessment" && "bg-warning",
                      notification.type === "system" && "bg-ink-soft",
                      (!notification.type || notification.type === "account") && "bg-brand"
                    )}>
                      <Icon name="notifications" className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={cn("text-sm font-medium text-ink", !notification.read_at && "font-semibold")}>
                        {notification.title}
                      </p>
                      <p className="text-xs text-muted truncate">{notification.message}</p>
                      <p className="mt-1 text-[10px] text-faint">{formatDateTime(notification.created_at)}</p>
                    </div>
                    {!notification.read_at && (
                      <span className="flex-shrink-0 h-2 w-2 rounded-full bg-brand" aria-hidden="true" />
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}