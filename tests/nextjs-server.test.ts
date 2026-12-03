import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { applyLibSqlMigrations, createLibSqlDatabase, type LibSqlAdapter } from "@/server/database";
import { handleApiRequest, type Env } from "@/server/handler";
import { getRepo } from "@/server/db";
import { SESSION_COOKIE_NAME, signSession } from "@/server/auth";
import { proxy } from "@/proxy";

const SECRET = "nextjs-integration-test-secret-0123456789";

describe("Next.js LibSQL adapter + HttpOnly cookie auth + proxy guard", () => {
  let adapter: LibSqlAdapter;
  let env: Env;

  beforeAll(async () => {
    adapter = await createLibSqlDatabase({ url: ":memory:" });
    env = { DB: adapter.db, SLAMS_JWT_SECRET: SECRET, ALLOWED_ORIGINS: "" };
  });

  afterAll(() => {
    adapter?.close();
  });

  it("applies migrations idempotently and seeds demo data on LibSQL", async () => {
    const secondRun = await applyLibSqlMigrations(adapter.client);
    expect(secondRun).toEqual([]);

    const repo = await getRepo(adapter.db);
    const overview = await repo.adminOverview();
    expect(overview.counts.students).toBeGreaterThan(0);
    expect(overview.counts.courses).toBeGreaterThan(0);
  });

  it("authenticates end-to-end using HttpOnly session cookies without Bearer headers", async () => {
    const loginRes = await handleApiRequest(
      new Request("https://attendance.example.edu/api/auth/login", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://attendance.example.edu",
        },
        body: JSON.stringify({ email: "admin@slams.edu", password: "password123" }),
      }),
      env,
    );
    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");
    expect(setCookie).toContain("Secure");

    const cookiePair = setCookie.split(";")[0];

    const meRes = await handleApiRequest(
      new Request("https://attendance.example.edu/api/auth/me", {
        headers: { cookie: cookiePair },
      }),
      env,
    );
    expect(meRes.status).toBe(200);
    const me = (await meRes.json()) as { email: string; role: string };
    expect(me.email).toBe("admin@slams.edu");
    expect(me.role).toBe("admin");

    const logoutRes = await handleApiRequest(
      new Request("https://attendance.example.edu/api/auth/logout", {
        method: "POST",
        headers: { cookie: cookiePair },
      }),
      env,
    );
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get("set-cookie") ?? "").toContain("Max-Age=0");

    // Stale cookie after logout is rejected by server-side auth_version check.
    const meAfterLogout = await handleApiRequest(
      new Request("https://attendance.example.edu/api/auth/me", {
        headers: { cookie: cookiePair },
      }),
      env,
    );
    expect(meAfterLogout.status).toBe(401);
  });

  it("supports Vercel IP geolocation headers for venue-locked attendance", async () => {
    const repo = await getRepo(adapter.db);
    const course = await repo.getCourseByCode("CSC 305");
    const lec = await repo.getUserByEmail("lecturer@slams.edu");
    const stu = await repo.getUserByEmail("student@slams.edu");

    const session = await repo.startSession({
      courseId: course!.id,
      lecturerId: lec!.id,
      durationMinutes: 10,
      latitude: 6.5,
      longitude: 3.4,
      radiusMeters: 250,
    });

    const stuToken = await signSession(
      { sub: stu!.id, role: "student", name: stu!.name, v: stu!.authVersion },
      env,
    );

    const attendRes = await handleApiRequest(
      new Request("https://attendance.example.edu/api/attendance", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `${SESSION_COOKIE_NAME}=${stuToken}`,
          "x-vercel-ip-latitude": "6.5004",
          "x-vercel-ip-longitude": "3.4004",
          "x-vercel-id": "fra1::iad1::abc123",
        },
        body: JSON.stringify({ code: session.code }),
      }),
      env,
    );
    expect(attendRes.status).toBe(200);

    await repo.endSession(session.id);
  });

  it("enforces authentication and role boundaries in Next.js proxy.ts", async () => {
    process.env.SLAMS_JWT_SECRET = SECRET;
    try {
      const anonRes = await proxy(new NextRequest("https://attendance.example.edu/admin/courses"));
      expect(anonRes.status).toBe(307);
      expect(anonRes.headers.get("location")).toBe("https://attendance.example.edu/login");

      const studentToken = await signSession(
        { sub: "stu-1", role: "student", name: "Ada", v: 1 },
        { SLAMS_JWT_SECRET: SECRET },
      );
      const wrongRoleRes = await proxy(
        new NextRequest("https://attendance.example.edu/admin/courses", {
          headers: { cookie: `${SESSION_COOKIE_NAME}=${studentToken}` },
        }),
      );
      expect(wrongRoleRes.status).toBe(307);
      expect(wrongRoleRes.headers.get("location")).toBe("https://attendance.example.edu/student");

      const okRes = await proxy(
        new NextRequest("https://attendance.example.edu/student/attend", {
          headers: { cookie: `${SESSION_COOKIE_NAME}=${studentToken}` },
        }),
      );
      expect(okRes.status).toBe(200);
    } finally {
      delete process.env.SLAMS_JWT_SECRET;
    }
  });
});
