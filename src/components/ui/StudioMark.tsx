const marks = { orbit: '01', star: '02', shine: '05', waves: '08', cells: '09', sun: '11', orb: '12' };

export function StudioMark({ name, size = 22 }: { name: keyof typeof marks; size?: number }) {
  const mask = `url(/marks/${marks[name]}.png) center / contain no-repeat`;
  return <span aria-hidden className="inline-block shrink-0 bg-current"
    style={{ width: size, height: size, mask, WebkitMask: mask }} />;
}

/** Stable per collection, independent of sort order or renames. */
export function CoverMark({ seed, project = false }: { seed: string; project?: boolean }) {
  const options = project ? ['orbit', 'sun', 'cells', 'orb'] as const : ['star', 'shine', 'waves'] as const;
  const hash = Array.from(seed).reduce((n, c) => (31 * n + c.charCodeAt(0)) >>> 0, 0);
  return (
    <span aria-hidden className="pointer-events-none absolute bottom-2.5 right-2.5 grid size-8 place-items-center rounded-full border border-white/20 bg-black/20 text-white shadow-sm backdrop-blur-md">
      <StudioMark name={options[hash % options.length]} size={21} />
    </span>
  );
}
