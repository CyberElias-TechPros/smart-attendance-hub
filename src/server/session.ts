// Next.js Server Component session helpers.
//
// Reads the HttpOnly `slams_session` cookie via `next/headers`, verifies the
// JWT signature + server-side `auth_version` against the live SQLite/LibSQL
// database, and enforces role-based redirects before layouts/pages render.

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE_NAME, verifySession } from "./auth";
import { getServerRepo } from "./database";
import type { Role, User } from "./types";

export function roleHome(role: Role): string {
  return role === "admin" ? "/admin" : role === "lecturer" ? "/lecturer" : "/student";
}

export async function getCurrentUser(): Promise<User | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) return null;
  let token = raw;
  try {
    token = decodeURIComponent(raw);
  } catch {
    /* keep raw */
  }
  const sess = await verifySession(token);
  if (!sess) return null;
  const repo = await getServerRepo();
  const user = await repo.getUser(sess.sub);
  if (!user) return null;
  if (sess.v !== undefined && sess.v !== user.authVersion) return null;
  return user;
}

export async function requireServerAuth(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireServerRole(role: Role): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== role) redirect(roleHome(user.role));
  return user;
}
