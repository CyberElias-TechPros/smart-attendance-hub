"use client";

import { useSearchParams } from "next/navigation";
import { useMemo } from "react";

/** Convert Next.js ReadonlyURLSearchParams into a plain key-value object for filter normalisers. */
export function useSearchRecord(): Record<string, string> {
  const sp = useSearchParams();
  const raw = sp?.toString() ?? "";
  return useMemo(() => {
    const out: Record<string, string> = {};
    const parsed = new URLSearchParams(raw);
    for (const [k, v] of parsed.entries()) {
      out[k] = v;
    }
    return out;
  }, [raw]);
}

/** Build a clean Next.js URL string with optional search query parameters. */
export function buildUrl(path: string, search?: Record<string, unknown>): string {
  if (!search) return path;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(search)) {
    if (v === undefined || v === null || v === "") continue;
    params.set(k, String(v));
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}
