import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function DELETE(_request: NextRequest, context: { params: Promise<{ connectionId: string }> }) {
  const { connectionId } = await context.params;
  if (!z.uuid().safeParse(connectionId).success) return NextResponse.json({ error: "Connection not found" }, { status: 404 });
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    const admin = createSupabaseAdminClient();
    const { data: revoked, error } = await admin.rpc("revoke_social_connection", { p_connection: connectionId, p_user: user.id });
    if (error) throw error;
    if (!revoked) return NextResponse.json({ error: "Connection not found" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch {
    console.error("Social connection removal failed");
    return NextResponse.json({ error: "Could not remove the connection" }, { status: 500 });
  }
}
