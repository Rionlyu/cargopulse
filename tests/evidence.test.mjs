import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { build } from 'vite';

// Exercise the same URL and raw-text imports that the browser build uses, offline.
const evidence = async () => {
  const [result] = await build({ configFile: false, logLevel: 'silent',
    build: { write: false, minify: false, lib: {
      entry: fileURLToPath(new URL('../src/evidence.ts', import.meta.url)), formats: ['es'], fileName: 'evidence',
    } },
  });
  return import('data:text/javascript;base64,' + Buffer.from(result.output[0].code).toString('base64'));
};
let loaded;
const bundle = () => loaded ??= evidence();

test('the dated two-tile Sentinel archive is bundled over the full atlas extent', async () => {
  const { scene } = await bundle();
  assert.deepEqual(scene.bounds, [16.89, 50.2, 17.92, 50.76]);
  assert.equal(scene.acquired, '2026-11-15T10:06:33.196Z');
  assert.deepEqual(new URL(scene.source).searchParams.get('ids').split(',').sort(),
    ['S2B_33UXR_20261115_0_L2A', 'S2B_33UXS_20261115_0_L2A']);
  assert.match(scene.url, /^data:image\/webp;base64,/);
  const raster = Buffer.from(scene.url.split(',')[1], 'base64');
  assert.equal(raster.toString('ascii', 8, 12), 'WEBP');
  assert.equal(raster.toString('ascii', 12, 16), 'VP8X'); // alpha preserves no-data
  assert.deepEqual([1 + raster.readUIntLE(24, 3), 1 + raster.readUIntLE(27, 3)], [2923, 2491]);
  assert.equal(createHash('sha256').update(raster).digest('hex'),
    '97d6408d7fbfb13dbb9432c4f84bb7818da89146c60b8214020c1f89ce79c0b1');
});

test('CEMS flood path uses atlas coordinates and leaves source holes unfilled', async () => {
  const { flood } = await bundle();
  assert.equal(flood.observed, '2024-09-18T09:50:00Z');
  assert.ok(flood.source.endsWith('/EMSR756_AOI03_DEL_MONIT01_v1.zip'));
  const polygons = flood.path.trim().split('\n'); // one original feature per line
  assert.equal(polygons.length, 607);
  const rings = polygons.flatMap(p => [...p.matchAll(/M([^MZ]+)Z/g)].map(m =>
    m[1].split(' ').map(pair => pair.split(',').map(Number))));
  assert.equal(rings.length, 968); // includes holes made explicit from touching rings
  assert.ok(rings.every(r => r.length >= 3 && r.every(([x,y]) => Number.isFinite(x) && Number.isFinite(y))));
  function filled(lon, lat) {
    const x = (lon - 16.89) * 7095, y = (50.76 - lat) * 11120;
    let winding = 0; // default SVG nonzero fill rule
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [x1,y1] = ring[j], [x2,y2] = ring[i];
        const side = (x2-x1)*(y-y1) - (y2-y1)*(x-x1);
        if (y1 <= y && y2 > y && side > 0) winding++;
        if (y1 > y && y2 <= y && side < 0) winding--;
      }
    }
    return winding !== 0;
  }
  // Checks against interiors in the original, unprojected observedEventA member.
  assert.equal(filled(17.344308, 50.477850), true);  // feature 604
  assert.equal(filled(17.4317603, 50.4936529), true); // feature 506
  assert.equal(filled(17.431045, 50.490697), false);  // hole in 506
  assert.equal(filled(16.90, 50.75), false);
});
