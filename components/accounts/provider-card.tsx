import { CheckCircle2, CircleAlert, ShieldCheck } from "lucide-react";
import { ConnectionAction } from "@/components/accounts/connection-action";
import { Card } from "@/components/ui/card";
import type { ProviderDefinition } from "@/lib/social/providers";

type ConnectedAccount = { id: string; platform: string; display_name: string; username: string | null; avatar_url: string | null };
type Connection = { id: string; status: string; social_accounts: ConnectedAccount[] };

export function ProviderCard({ provider, configured, connection }: { provider: ProviderDefinition; configured: boolean; connection?: Connection }) {
  const connected = connection?.status === "active";
  return (
    <Card className="flex h-full flex-col">
      <div className="flex items-start gap-4">
        <div className="flex -space-x-2">{provider.platforms.map(({ id, icon: Icon }) => <span key={id} className="grid size-11 place-items-center rounded-xl border-2 border-panel bg-slate-900 text-white shadow-sm"><Icon className="size-5" /></span>)}</div>
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="text-base font-bold text-ink">{provider.name}</h2>{connected ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700"><CheckCircle2 className="size-3" />Connected</span> : !configured ? <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700"><CircleAlert className="size-3" />Credentials needed</span> : null}</div><p className="mt-1 text-xs leading-5 text-muted">{provider.description}</p></div>
      </div>

      {connection?.social_accounts?.length ? <div className="mt-5 space-y-2">{connection.social_accounts.map((account) => <div key={account.id} className="flex items-center gap-3 rounded-xl border border-line-soft bg-canvas p-3"><span className="grid size-8 place-items-center rounded-full bg-panel text-xs font-bold text-muted shadow-sm">{account.display_name.slice(0, 2).toUpperCase()}</span><div className="min-w-0"><p className="truncate text-xs font-semibold text-ink">{account.display_name}</p><p className="truncate text-[10px] capitalize text-faint">{account.username ? `@${account.username}` : account.platform}</p></div></div>)}</div> : <div className="mt-5 rounded-xl bg-canvas p-3 text-[11px] leading-5 text-muted"><ShieldCheck className="mr-1 inline size-4 text-brand-300" />Postlane requests only the permissions needed for publishing and analytics.</div>}

      <p className="mt-4 text-[10px] leading-4 text-faint">{provider.setupNote}</p>
      <div className="mt-auto flex items-center justify-between gap-3 pt-5"><span className="text-[10px] text-faint">{provider.scopes.length} permissions</span><ConnectionAction provider={provider.id} configured={configured} connectionId={connection?.id} /></div>
    </Card>
  );
}
