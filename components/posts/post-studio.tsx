"use client";

import { useState } from "react";
import { PostComposer } from "@/components/posts/post-composer";
import { YouTubeUploader } from "@/components/posts/youtube-uploader";
import type { ComposerProject } from "@/lib/posts";

export function PostStudio({ projects, schedulerReady }: { projects: ComposerProject[]; schedulerReady: boolean }) {
  const [youtube, setYoutube] = useState(false);
  return (
    <div className="space-y-5">
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1" aria-label="Composer type" role="group">
        {[["Social post", false], ["YouTube Short", true]].map(([label, isYoutube]) => (
          <button key={String(label)} type="button" aria-pressed={youtube === isYoutube}
            onClick={() => setYoutube(Boolean(isYoutube))}
            className={`min-h-11 rounded-lg px-4 text-sm font-semibold ${youtube === isYoutube ? "bg-brand-600 text-white" : "text-slate-700"}`}>
            {label}
          </button>
        ))}
      </div>
      <div hidden={youtube}><PostComposer projects={projects} schedulerReady={schedulerReady} /></div>
      <div hidden={!youtube}><YouTubeUploader projects={projects} /></div>
    </div>
  );
}
