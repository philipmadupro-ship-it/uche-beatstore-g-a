import { describe, expect, it } from 'vitest';
import { BRIDGE_MARKER, flattenImports, injectBridge, isStudioFileIncluded, transpileBridgeFile } from '../../../scripts/addons/sync-studio';

describe('isStudioFileIncluded', () => {
  it('ships the app and its assets', () => {
    for (const p of ['index.html', 'NOTICE', 'src/main.js', 'src/ui/video.js', 'assets/u2c-links.png', 'assets/fonts/fonts.css', 'assets/fonts/Caveat-700-latin.woff2', 'assets/fonts/OFL-SpaceGrotesk.txt']) {
      expect(isStudioFileIncluded(p), p).toBe(true);
    }
  });
  it('never ships a licensed brand face, whatever its folder or extension', () => {
    for (const p of ['assets/fonts/AkiraExpanded.otf', 'assets/fonts/akira-expanded.woff2', 'assets/fonts/Synkopy.woff2', 'src/fonts/synkopy-bold.otf']) {
      expect(isStudioFileIncluded(p), p).toBe(false);
    }
  });
  it('leaves out tests, demos, notes, tooling and sample covers', () => {
    for (const p of ['tests/smoke.mjs', 'demo/a.mp3', 'refs/x.png', 'tools/x.mjs', 'BRIEF.md', 'PUBLISH-FILES.txt', 'assets/covers/cover-0.jpg', 'src/main.js.map', 'README-ASSETS.md']) {
      expect(isStudioFileIncluded(p), p).toBe(false);
    }
  });
});

describe('injectBridge', () => {
  it('adds one module script before </body>, once', () => {
    const once = injectBridge('<html><body><p>x</p></body></html>');
    expect(once).toContain(BRIDGE_MARKER);
    expect(once.indexOf('bridge/entry.js')).toBeLessThan(once.indexOf('</body>'));
    expect(injectBridge(once)).toBe(once);
    expect(injectBridge('<p>no body tag</p>')).toContain('bridge/entry.js');
  });
});

describe('bridge build', () => {
  it('flattens relative imports to ./<name>.js and leaves packages alone', () => {
    expect(flattenImports("import { a } from '../../visualizers/client-upload';")).toBe("import { a } from './client-upload.js';");
    expect(flattenImports("export { b } from './rules';")).toContain("'./rules.js'");
    expect(flattenImports("import x from 'typescript';")).toBe("import x from 'typescript';");
  });
  it('turns TypeScript into browser JavaScript with no types left', () => {
    const js = transpileBridgeFile("import type { T } from './rules';\nimport { v } from '../x/detect';\nexport const f = (n: number): string => String(n) + v;", 'a.ts');
    expect(js).not.toMatch(/: number|: string|import type/);
    expect(js).toContain("from './detect.js'");
    expect(js).not.toContain('./rules');
  });
});
