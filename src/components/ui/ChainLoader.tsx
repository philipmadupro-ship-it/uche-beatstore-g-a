/** Studio v8 brand.js B.logo, rendered at 25 fps from the original link
 * atlas. A single loop avoids booting the Studio engine during navigation. */
export function ChainLoader() {
  return (
    <span role="status" aria-label="Loading" className="inline-flex">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcSet="/u2c-still.webp" />
        {/* eslint-disable-next-line @next/next/no-img-element -- animated WebP with a static reduced-motion source */}
        <img src="/u2c-thread.webp" width={120} height={72} alt="" />
      </picture>
    </span>
  );
}

export function PageChainLoader() {
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-[#090909]">
      <ChainLoader />
    </div>
  );
}
