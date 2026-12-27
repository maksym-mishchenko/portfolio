// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

const read = (file: string) => readFileSync(path.resolve(__dirname, "../..", file), "utf8");

function contact(headers: Record<string, string>) {
  return new NextRequest("http://localhost/api/contact", {
    method: "POST",
    headers,
    body: "not json",
  });
}

describe("contact form limit", () => {
  it("counts by the address Cloudflare reports, not one the caller sends", async () => {
    const { POST } = await import("@/app/api/contact/route");
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const res = await POST(
        contact({ "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": `198.51.100.${attempt}, 203.0.113.7` }),
      );
      statuses.push(res.status);
    }

    expect(statuses.slice(-1)).toEqual([429]);
  });
});

describe("staging secret", () => {
  it("is never compared with === or !==", () => {
    for (const file of [
      "src/app/api/staging/auth/route.ts",
      "src/app/api/staging/approve/route.ts",
      "src/app/staging/page.tsx",
    ]) {
      expect(read(file)).not.toMatch(/(===|!==)\s*STAGING_SECRET/);
    }
  });

  it("matches only the identical non-empty value", async () => {
    const { safeEqual } = await import("@/lib/safe-equal");

    expect(safeEqual("abc", "abc")).toBe(true);
    for (const given of ["abd", "ab", "abcd", "", undefined, 7]) {
      expect(safeEqual(given, "abc")).toBe(false);
    }
    expect(safeEqual("", "")).toBe(false);
  });
});
