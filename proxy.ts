import { NextResponse, type NextRequest } from "next/server";
import { refreshSupabaseSession } from "@/lib/supabase/session";

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/") && ["POST", "PATCH", "PUT", "DELETE"].includes(request.method)) {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL;
    const origin = appUrl ? new URL(appUrl).origin : request.nextUrl.origin;
    if (request.headers.get("origin") !== origin) {
      return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
    }
  }
  return refreshSupabaseSession(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
