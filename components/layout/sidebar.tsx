"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { X, type LucideIcon } from "lucide-react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { primaryNavigation, workspaceNavigation } from "@/lib/navigation";

type SidebarProps = { open: boolean; onClose: () => void; account: string | null };

export function Sidebar({ open, onClose, account }: SidebarProps) {
  const pathname = usePathname();
  return (
    <>
      {open && <button className="fixed inset-0 z-40 bg-slate-950/30 backdrop-blur-sm lg:hidden" onClick={onClose} aria-label="Close navigation" />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-line bg-panel px-4 py-5 transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-10 items-center justify-between px-2">
          <Link href="/" className="flex items-center gap-2.5 font-bold tracking-tight text-ink" onClick={onClose}>
            {/* <span className="grid size-8 place-items-center rounded-xl bg-slate-950 text-sm text-brand-400 shadow-sm">P</span> */}
            <Image src="/speedmvps.webp" alt="" width={24} height={24} />
            <span className="text-lg">postlane</span>
          </Link>
          <button className="grid size-9 place-items-center rounded-lg text-muted hover:bg-raised lg:hidden" onClick={onClose} aria-label="Close menu"><X className="size-5" /></button>
        </div>

        <nav className="mt-6 space-y-1" aria-label="Main navigation">
          {primaryNavigation.map((item) => <NavigationLink key={item.label} item={item} active={pathname === item.href} onClick={onClose} />)}
        </nav>
        <p className="mb-2 mt-7 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-faint">Workspace</p>
        <nav className="space-y-1" aria-label="Workspace navigation">
          {workspaceNavigation.map((item) => <NavigationLink key={item.label} item={item} active={pathname === item.href} onClick={onClose} />)}
        </nav>

        <div className="mt-auto border-t border-line-soft pt-4">
          {account ? <div className="flex items-center gap-2 rounded-xl p-2">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-100 text-sm font-bold text-brand-300">{account[0]?.toUpperCase()}</span>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold" title={account}>{account}</span>
            <SignOutButton />
          </div> : <Link href="/login" onClick={onClose} className="block px-3 py-2 text-sm font-semibold text-brand-300">Sign in</Link>}
        </div>
      </aside>
    </>
  );
}

type NavigationItem = { label: string; href: string; icon: LucideIcon };
function NavigationLink({ item, active, onClick }: { item: NavigationItem; active: boolean; onClick: () => void }) {
  const Icon = item.icon;
  return (
    <Link href={item.href} onClick={onClick} aria-current={active ? "page" : undefined} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${active ? "bg-brand-50 text-brand-300" : "text-muted hover:bg-canvas hover:text-ink"}`}>
      <Icon className="size-[18px]" aria-hidden /><span>{item.label}</span>
    </Link>
  );
}
