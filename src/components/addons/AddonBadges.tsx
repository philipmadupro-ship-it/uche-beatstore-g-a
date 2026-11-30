import { ADDON_CAPABILITIES, type AddonManifest } from '@/lib/addons/manifest';

const CAPABILITY_WORDS: Record<(typeof ADDON_CAPABILITIES)[number], string> = {
  'track.read': 'beat details',
  'track.audio': 'beat audio',
  'track.cover': 'beat cover',
  'output.send': 'send results to the store',
};

const CLOUD_WORDS = { upload: 'send to the store', render: 'render on a worker', publish: 'publish to your channel' } as const;

const chipBase = 'rounded-full border px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider';
const chipQuiet = `${chipBase} border-white/10 text-white/50`;
const chipGood = `${chipBase} border-[#6DC6A4]/30 text-[#6DC6A4]`;

/** One look for what an add-on does locally, what is optionally in the cloud, and what it uses: identical on every add-on. */
export function AddonBadges({ manifest, showUses = false }: { manifest: AddonManifest; showUses?: boolean }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={chipGood}>Works on this computer</span>
        {manifest.cloud && (
          <span className={chipQuiet} title="Optional. Nothing here is needed to open or use the add-on.">
            Optional cloud: {manifest.cloud.features.map((f) => CLOUD_WORDS[f]).join(' · ')}
          </span>
        )}
      </div>
      {showUses && manifest.capabilities.length > 0 && (
        <p className="text-[10px] font-mono uppercase tracking-[0.15em] text-white/40">
          Uses: {manifest.capabilities.map((c) => CAPABILITY_WORDS[c]).join(' · ')}
        </p>
      )}
    </div>
  );
}
