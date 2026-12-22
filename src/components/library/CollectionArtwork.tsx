import { ArtworkFallback } from '@/components/ui/ArtworkFallback';

export function CollectionArtwork({ item, kind }: {
  item: { id: string; cover_url?: string | null; preview_covers?: string[] };
  kind: 'playlist' | 'project';
}) {
  const covers = Array.from(new Set(item.preview_covers?.filter(Boolean))).slice(0, 4);
  const mosaic = !item.cover_url && covers.length > 1;
  return mosaic ? (
    <div className="grid size-full grid-cols-2 auto-rows-fr gap-px">
      {covers.map((src, index) => (
        <div key={src} className={`relative min-h-0 overflow-hidden ${covers.length === 3 && index === 0 ? 'row-span-2' : ''}`}>
          <ArtworkFallback src={src} alt="" kind={kind} seed={item.id} sizes="95px" className="object-cover" />
        </div>
      ))}
    </div>
  ) : (
    <ArtworkFallback src={item.cover_url || covers[0]} seed={item.id} alt="" kind={kind} sizes="(max-width: 500px) 38vw, 190px" className="object-cover motion-safe:transition-transform duration-300 group-hover:scale-105" />
  );
}
