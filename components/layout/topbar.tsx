"use client";

import Link from "next/link";
import { Menu, Plus } from "lucide-react";

export function Topbar({ onOpenNavigation }: { onOpenNavigation: () => void }) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6 lg:px-10">
      <button className="grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden" onClick={onOpenNavigation} aria-label="Open navigation"><Menu className="size-5" /></button>
      <div className="ml-auto flex items-center gap-2">
        <Link href="/create" className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700">
          <Plus className="size-4" aria-hidden /> Create post
        </Link>
      </div>
    </header>
  );
}
