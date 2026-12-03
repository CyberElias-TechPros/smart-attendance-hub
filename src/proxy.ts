import { NextResponse, type NextRequest, type ProxyConfig } from "next/server";
import { SESSION_COOKIE_NAME, verifySession } from "@/server/auth";
import type { Role } from "@/server/types";

function homeForRole(role: Role): string {
  return role === "admin" ? "/admin" : role === "lecturer" ? "/lecturer" : "/student";
}

function requiredRoleForPath(pathname: string): Role | "any" | null {
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return "admin";
  if (pathname === "/print" || pathname.startsWith("/print/")) return "admin";
  if (pathname === "/lecturer" || pathname.startsWith("/lecturer/")) return "lecturer";
  if (pathname === "/student" || pathname.startsWith("/student/")) return "student";
  if (pathname === "/settings" || pathname.startsWith("/settings/")) return "any";
  return null;
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  const needed = requiredRoleForPath(pathname);
  if (!needed) return NextResponse.next();

  const rawCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  let token = rawCookie ?? "";
  if (token) {
    try {
      token = decodeURIComponent(token);
    } catch {
      /* keep raw */
    }
  }

  const sess = token ? await verifySession(token) : null;
  if (!sess) {
    const loginUrl = new URL("/login", request.url);
    const res = NextResponse.redirect(loginUrl);
    if (rawCookie) {
      res.cookies.delete(SESSION_COOKIE_NAME);
    }
    return res;
  }

  if (needed !== "any" && sess.role !== needed) {
    return NextResponse.redirect(new URL(homeForRole(sess.role), request.url));
  }

  return NextResponse.next();
}

export const config: ProxyConfig = {
  matcher: [
    "/admin/:path*",
    "/lecturer/:path*",
    "/student/:path*",
    "/settings/:path*",
    "/print/:path*",
  ],
};
