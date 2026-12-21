import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

interface ProxyUser {
  role?: { slug?: string } | null;
  must_change_password?: boolean;
}

const TRAINEE_PATHS = ["/trainee", "/programmes", "/notifications", "/profile", "/change-password"];

const API_TARGET = process.env.API_PROXY_TARGET || "http://127.0.0.1:8000";
const SESSION_COOKIE = process.env.API_SESSION_COOKIE || "cdrrmd-session";
const PUBLIC_PAGES = ["/login", "/register"];

const PERSONAL_PATHS = ["/notifications", "/profile"];

async function authenticatedUser(request: NextRequest): Promise<ProxyUser | null> {
  const cookies = request.headers.get("cookie") ?? "";

  if (!cookies.split(";").some((cookie) => cookie.trim().startsWith(`${SESSION_COOKIE}=`))) {
    return null;
  }

  try {
    // Sanctum only treats a request as stateful (session-cookie based) when
    // the Origin/Referer matches a configured stateful domain. Server-side
    // proxy fetches do not inherit the browser's Origin/Referer headers, so
    // forward them explicitly; otherwise /api/v1/user returns 401 even though
    // the browser session cookie is valid.
    const origin = request.headers.get("origin") ?? request.nextUrl.origin;
    const referer = request.headers.get("referer") ?? `${origin}/`;

    const response = await fetch(`${API_TARGET}/api/v1/user`, {
      headers: {
        Accept: "application/json",
        Cookie: cookies,
        Origin: origin,
        Referer: referer,
        "X-Requested-With": "XMLHttpRequest",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });

    if (!response.ok) return null;

    const data = (await response.json()) as { user?: ProxyUser };
    return data.user ?? null;
  } catch {
    return null;
  }
}

function destinationFor(user: ProxyUser, next: string | null): string {
  if (user.must_change_password) return "/change-password";

  const requested =
    next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/login") && !next.startsWith("/change-password")
      ? next
      : "";

  if (user.role?.slug === "etc_trainee") {
    if (
      requested &&
      (requested.startsWith("/trainee") ||
        requested.startsWith("/programmes") ||
        PERSONAL_PATHS.some((path) => requested.startsWith(path)))
    ) {
      return requested;
    }

    return "/trainee/dashboard";
  }

  if (requested && !requested.startsWith("/trainee")) {
    return requested;
  }

  return "/dashboard";
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isPublic = PUBLIC_PAGES.includes(pathname);
  const user = await authenticatedUser(request);

  // If user is not authenticated and on a public page, just let them stay
  if (!user && isPublic) {
    return NextResponse.next();
  }

  if (!user) {
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", `${pathname}${search}`);
    }

    return NextResponse.redirect(loginUrl);
  }

  // If user IS authenticated and on a public page (/login), redirect to their
  // role landing page (or the safe ?next destination).
  if (isPublic || pathname === "/") {
    return NextResponse.redirect(
      new URL(destinationFor(user, request.nextUrl.searchParams.get("next")), request.url)
    );
  }

  if (user.must_change_password && pathname !== "/change-password") {
    return NextResponse.redirect(new URL("/change-password", request.url));
  }

  const trainee = user.role?.slug === "etc_trainee";

  // /trainees (plural) is admin trainee management. /trainee/* (singular) is
  // the trainee portal and must only be reachable by trainees.
  const isTraineePortal = pathname === "/trainee" || pathname.startsWith("/trainee/");
  const isAdminTrainees = pathname === "/trainees" || pathname.startsWith("/trainees/");

  if (trainee) {
    const allowed = TRAINEE_PATHS.some((path) => pathname.startsWith(path));
    if (!allowed || isAdminTrainees) {
      return NextResponse.redirect(new URL("/trainee/dashboard", request.url));
    }
  } else if (isTraineePortal && !isAdminTrainees) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|sanctum|_next/static|_next/image|favicon.ico|.*\\..*).*)",
  ],
};
