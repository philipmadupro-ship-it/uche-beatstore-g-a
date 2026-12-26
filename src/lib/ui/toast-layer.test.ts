import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(p, 'utf8');

/**
 * A menu item that asks `confirmToast` keeps its menu open until the answer. With
 * both at 260 the menu painted over the confirm button: at phone width "Remove"
 * could not be tapped.
 */
describe('confirm toasts sit above anchored overlays', () => {
  const toast = Number(read('src/app/globals.css').match(/--z-toast:\s*(\d+)/)?.[1]);

  it.each(['ActionMenu', 'Dropdown', 'Popover'])('above ui/%s', (name) => {
    const layers = [...read(`src/components/ui/${name}.tsx`).matchAll(/z-\[(\d+)\]/g)].map((m) => Number(m[1]));
    expect(layers.length).toBeGreaterThan(0);
    expect(toast).toBeGreaterThan(Math.max(...layers));
  });
});
