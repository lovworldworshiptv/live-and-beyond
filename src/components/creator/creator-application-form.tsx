import { useState } from "react";
import { CREATOR_CATEGORIES, type CreatorApplicationInput } from "@/lib/creator-application";

const field = "w-full px-4 rounded-lg bg-surface border border-input text-base focus:outline-hidden focus:ring-2 focus:ring-ring";

export function CreatorApplicationFields({ value, onChange }: { value: CreatorApplicationInput; onChange: (v: CreatorApplicationInput) => void }) {
  const set = (k: keyof CreatorApplicationInput, v: string) => onChange({ ...value, [k]: v });
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="app-channel" className="block text-sm font-medium">Proposed channel name</label>
        <input id="app-channel" required maxLength={80} value={value.channel_name} onChange={e => set("channel_name", e.target.value)} placeholder="e.g. Grace Music TV" className={`${field} h-12`} />
      </div>
      <div className="space-y-2">
        <label htmlFor="app-category" className="block text-sm font-medium">Main content category</label>
        <select id="app-category" required value={value.category} onChange={e => set("category", e.target.value)} className={`${field} h-12`}>
          <option value="">Choose a category</option>
          {CREATOR_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <div className="space-y-2">
        <label htmlFor="app-description" className="block text-sm font-medium">What will you publish?</label>
        <textarea id="app-description" required rows={3} maxLength={1000} value={value.description} onChange={e => set("description", e.target.value)} placeholder="Live TV, radio, movies or podcasts — tell us about your channel and audience." className={`${field} py-3`} />
      </div>
    </div>
  );
}

export function useCreatorApplicationDraft(initial?: Partial<CreatorApplicationInput>) {
  return useState<CreatorApplicationInput>({ channel_name: "", category: "", description: "", ...initial });
}
