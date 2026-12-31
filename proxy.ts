import { getSessionCookie } from "better-auth/cookies";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { withinBudget } from "@/lib/request-budget";

export function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (path.startsWith("/api/") || req.method === "POST") {
    const ip =
      process.env.VERCEL === "1" && req.headers.get("x-vercel-forwarded-for");
    const shared = path === "/api/partage";
    if (
      ip &&
      !withinBudget((shared ? "share:" : "app:") + ip, shared ? 60 : 300)
    ) {
      return NextResponse.json(
        { error: "Trop de demandes. Réessaie dans une minute." },
        {
          status: 429,
          headers: { "Retry-After": "60", "Cache-Control": "no-store" },
        },
      );
    }
    if (path.startsWith("/api/")) return NextResponse.next();
  }
  const sessionCookie = getSessionCookie(req, { cookiePrefix: "words" });

  if (!sessionCookie) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*", "/dashboard/:path*", "/account/:path*"],
};
