const marks = { orbit: '01', star: '02', shine: '05', waves: '08', cells: '09', sun: '11', orb: '12' };

export function StudioMark({ name, size = 22 }: { name: keyof typeof marks; size?: number }) {
  const mask = `url(/marks/${marks[name]}.png) center / contain no-repeat`;
  return <span aria-hidden className="inline-block shrink-0 bg-current"
    style={{ width: size, height: size, mask, WebkitMask: mask }} />;
}
