"use client";

import { useState } from "react";
import { BarChart3, CalendarClock, FileText, Send } from "lucide-react";

export type ChartTotals = {
  published: number;
  scheduled: number;
  drafts: number;
  platforms: Record<string, { published: number; failed: number }>;
};

const platforms = [
  ["facebook", "Facebook"], ["instagram", "Instagram"], ["youtube", "YouTube Shorts"],
  ["linkedin", "LinkedIn"], ["x", "X"], ["threads", "Threads"],
];

const sample: ChartTotals = {
  published: 22, scheduled: 4, drafts: 3,
  platforms: {
    facebook: { published: 8, failed: 1 }, instagram: { published: 6, failed: 2 },
    youtube: { published: 3, failed: 0 }, linkedin: { published: 5, failed: 1 },
  },
};

export function PublishingChart({ live }: { live: ChartTotals | null }) {
  const [showSample, setShowSample] = useState(false);
  const totals = showSample ? sample : live;
  const rows = platforms.map(([id, name]) => ({
    name, ...(totals?.platforms[id] ?? { published: 0, failed: 0 }),
  }));
  const scale = Math.max(1, ...rows.map(({ published, failed }) => published + failed));
  const cards = [
    { label: "Published posts", value: totals?.published, icon: Send },
    { label: "Scheduled posts", value: totals?.scheduled, icon: CalendarClock },
    { label: "Drafts", value: totals?.drafts, icon: FileText },
  ];

  return (
    <section className="space-y-4" aria-labelledby="publishing-summary">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="publishing-summary" className="text-lg font-semibold">Publishing summary</h2>
          <p className="mt-1 text-sm text-muted">{showSample ? "Demo data for testing" : "Based on your latest 50 Postlane records"}</p>
        </div>
        <div className="inline-flex rounded-lg border border-line bg-panel p-1" role="group" aria-label="Analytics data source">
          {[false, true].map((isSample) => <button key={String(isSample)} type="button"
            aria-pressed={showSample === isSample} onClick={() => setShowSample(isSample)}
            className={`min-h-9 rounded-md px-3 text-sm font-medium ${showSample === isSample ? "bg-brand-100 text-brand-300" : "text-muted hover:bg-raised"}`}>
            {isSample ? "Sample data" : "Workspace data"}
          </button>)}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {cards.map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-2xl border border-line bg-panel p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-secondary"><Icon className="size-4 text-brand-300" aria-hidden />{label}</p>
            <p className="mt-3 text-3xl font-semibold tabular-nums">{value ?? "—"}</p>
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-line bg-panel p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 font-semibold"><BarChart3 className="size-5 text-brand-300" aria-hidden /> Results by platform</h3>
          {totals && <p className="flex flex-wrap gap-3 text-sm text-muted">
            <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-sm bg-brand-400" aria-hidden />Published</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-sm bg-rose-400" aria-hidden />Failed</span>
          </p>}
        </div>
        {totals ? (
          <>
            <ul className="mt-5 space-y-3">
              {rows.map(({ name, published, failed }) => (
                <li key={name} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 text-sm sm:grid-cols-[8.5rem_minmax(0,1fr)_6rem]">
                  <span className="font-medium text-secondary">{name}</span>
                  <div aria-hidden="true" className="order-last col-span-2 flex h-2 overflow-hidden rounded-full bg-raised sm:order-none sm:col-span-1">
                    <span className="bg-brand-400" style={{ width: `${100 * published / scale}%` }} />
                    <span className="bg-rose-400" style={{ width: `${100 * failed / scale}%` }} />
                  </div>
                  <span className="text-right tabular-nums text-muted"><span className="text-brand-300">{published}<span className="sr-only"> published</span></span> / <span className="text-rose-700">{failed}<span className="sr-only"> failed</span></span></span>
                </li>
              ))}
            </ul>
            {rows.every(({ published, failed }) => published + failed === 0) &&
              <p className="mt-5 border-t border-line pt-3 text-sm text-muted">Publishing results will appear here after your first attempt. Select Sample data to preview the chart.</p>}
          </>
        ) : <p className="mt-4 text-sm text-muted">Workspace data is unavailable. Select Sample data to preview the chart.</p>}
      </div>
    </section>
  );
}
