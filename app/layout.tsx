import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Postlane",
    template: "%s · Postlane",
  },
  description: "Plan, publish, and understand every social channel from one workspace.",
  icons: { icon: "/speedmvps.webp" },
};


export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  let account: string | null = null;
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getClaims();
    account = typeof data?.claims.email === "string" ? data.claims.email : null;
  }
  return (
    <html lang="en">
      <body>
        <AppShell account={account}>{children}</AppShell>
      </body>
    </html>
  );
}
