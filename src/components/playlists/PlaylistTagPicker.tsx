'use client';
import { useState } from 'react';
import { TAG_TAXONOMY } from '@/lib/types/tags';
import { usePlaylistTags } from '@/hooks/usePlaylistTags';
import { Plus } from '@/lib/ui/silverline';

/** Tag picker for a playlist — reuses the track taxonomy (genre/mood/instrument/status). */
export function PlaylistTagPicker({ playlistId }: { playlistId: string }) {
  const { tags, toggleTag } = usePlaylistTags(playlistId);
  const [customTag, setCustomTag] = useState('');
  const handleToggle = (tag: string, category: string) => toggleTag.mutate({ tag, category, active: tags.includes(tag) });
  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const t = customTag.trim();
    if (!t || tags.includes(t)) return;
    toggleTag.mutate({ tag: t, category: 'custom', active: false });
    setCustomTag('');
  };
  return (
    <div className="space-y-5 p-4 bg-[#0D0D0A] border border-white/10 rounded-2xl w-full max-w-sm shadow-[0_24px_60px_-12px_rgba(0,0,0,0.7)]">
      <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">Playlist tags</h3>
      {Object.entries(TAG_TAXONOMY).map(([category, options]) => (
        <div key={category} className="space-y-2">
          <label className="text-[9px] font-bold uppercase tracking-widest text-white/50 ml-1">{category}</label>
          <div className="flex flex-wrap gap-1.5">
            {options.map((tag) => {
              const active = tags.includes(tag);
              return (
                <button key={tag} onClick={() => handleToggle(tag, category)}
                  className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all border ${active ? 'bg-white/[0.14] text-white border-white/30 font-bold' : 'bg-transparent text-white/50 border-white/20 hover:text-white'}`}>
                  {tag}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <form onSubmit={handleAddCustom} className="pt-4 border-t border-white/10">
        <div className="relative group">
          <input type="text" value={customTag} onChange={(e) => setCustomTag(e.target.value)} placeholder="ADD CUSTOM TAG..."
            className="w-full bg-[#090907] border border-white/10 rounded-xl py-3 pl-10 pr-4 text-[10px] font-bold uppercase tracking-widest text-white placeholder:text-white/40 focus:outline-none focus:border-white/50 transition-all" />
          <Plus size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 group-focus-within:text-white transition-colors" />
        </div>
      </form>
    </div>
  );
}
