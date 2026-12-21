"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { Avatar } from "@/components/ui/Avatar";
import { Icon } from "@/components/ui/Icon";
import { NotificationPopover } from "./NotificationPopover";
import { pageTitleForPath } from "./navigation";
import { Button } from "@/components/ui/Primitives";

export default function Header({
  collapsed,
  onMenu,
  onCollapse,
}: {
  collapsed: boolean;
  onMenu: () => void;
  onCollapse: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [search, setSearch] = useState("");
  const [unreadCount, setUnreadCount] = useState(user?.unread_notifications ?? 0);
  const [showUserMenu, setShowUserMenu] = useState(false);

  // Auth user resolves asynchronously — sync the badge when identity loads.
  useEffect(() => {
    if (user) setUnreadCount(user.unread_notifications ?? 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handleLogout = async () => {
    setShowUserMenu(false);
    await logout();
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-line bg-surface px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          id="mobile-nav-toggle"
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-line text-ink-soft transition-colors hover:bg-canvas hover:text-ink lg:hidden"
          onClick={onMenu}
        >
          <Icon name="menu" className="h-5 w-5" />
        </button>
        <button
          type="button"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          onClick={onCollapse}
          className="hidden h-9 w-9 items-center justify-center rounded-md border border-line text-ink-soft transition-colors hover:bg-canvas hover:text-ink lg:inline-flex"
        >
          <Icon name={collapsed ? "chevronRight" : "chevronLeft"} className="h-5 w-5" />
        </button>
        <h1 className="truncate font-display text-lg font-semibold text-ink sm:text-xl">
          {pageTitleForPath(pathname)}
        </h1>
      </div>

      <div className="flex shrink-0 items-center gap-3 sm:gap-4">
        <form
          className="relative hidden w-64 sm:block"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            const target = pathname.startsWith("/trainee") ? "/trainee/program" : "/trainees";
            router.push(`${target}?search=${encodeURIComponent(search.trim())}`);
          }}
        >
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint">
            <Icon name="search" className="h-4 w-4" />
          </span>
          <input
            type="search"
            placeholder="Search trainees, modules…"
            aria-label="Search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="h-10 w-full rounded-md border border-line bg-canvas pl-9 pr-3 text-sm text-ink outline-none transition-colors placeholder:text-muted hover:border-line-strong focus:border-brand focus:bg-surface focus:ring-2 focus:ring-brand/15"
          />
        </form>

        <NotificationPopover unreadCount={unreadCount} onUnreadCountChange={setUnreadCount} />

        <div className="relative">
          <button
            type="button"
            className="flex items-center gap-2.5 border-l border-line pl-3 sm:pl-4 pr-2 hover:bg-canvas transition-colors"
            onClick={() => setShowUserMenu(!showUserMenu)}
            aria-expanded={showUserMenu}
            aria-haspopup="true"
          >
            <Avatar src={user?.avatar_url} name={user?.name} size="sm" />
            <div className="hidden flex-col md:flex">
              <span className="text-sm font-medium leading-tight text-ink">{user?.name ?? "User"}</span>
              <span className="text-xs leading-tight text-muted">{user?.role?.name ?? ""}</span>
            </div>
            <Icon name="chevronDown" className={`h-4 w-4 text-muted transition-transform ${showUserMenu ? "rotate-180" : ""}`} />
          </button>

          {showUserMenu && (
            <div className="absolute right-0 top-full mt-2 w-48 rounded-md border border-line bg-surface shadow-dialog py-1.5 z-50">
              <button
                type="button"
                className="flex w-full items-center gap-2 px-3 py-2 text-sm text-ink hover:bg-canvas"
                onClick={() => router.push("/profile")}
              >
                <Icon name="user" className="h-4 w-4" />
                Profile
              </button>
              <button
                type="button"
                className="flex w-full items-center gap-2 px-3 py-2 text-sm text-ink hover:bg-canvas"
                onClick={() => router.push("/change-password")}
              >
                <Icon name="lock" className="h-4 w-4" />
                Change Password
              </button>
              <hr className="my-1.5 border-line" />
              <button
                type="button"
                className="flex w-full items-center gap-2 px-3 py-2 text-sm text-danger hover:bg-danger-soft"
                onClick={handleLogout}
              >
                <Icon name="logOut" className="h-4 w-4" />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
