import imageUrl from './assets/observations/nysa-s2b-2026-11-15.webp';
import floodPath from './assets/observations/emsr756-aoi03-monit01.path.txt?raw';

export const scene: {
  url: string | null;
  /** WGS84 pixel edges: west, south, east, north. */
  bounds: [number, number, number, number];
  acquired: string | null;
  title: string;
  source: string;
  credit: string;
} = {
  url: imageUrl,
  bounds: [16.89, 50.2, 17.92, 50.76],
  // Earliest contributing tile's STAC datetime; the second is 14.338 s later.
  acquired: '2026-11-15T10:06:33.196Z',
  title: 'Nysa–Otmuchów · Sentinel-2B true colour (archive)',
  source: 'https://earth-search.aws.element84.com/v1/search?collections=sentinel-2-l2a&ids=S2B_33UXS_20261115_0_L2A,S2B_33UXR_20261115_0_L2A',
  credit: 'Contains modified Copernicus Sentinel data 2026 · Earth Search / Element 84',
};

export const flood: {
  path: string;
  observed: string;
  title: string;
  source: string;
  credit: string;
} = {
  path: floodPath,
  observed: '2024-09-18T09:50:00Z',
  title: 'Nysa · observed flood extent (EMSR756 AOI03 MONIT01)',
  source: 'https://rapidmapping.emergency.copernicus.eu/backend/EMSR756/AOI03/DEL_MONIT01/EMSR756_AOI03_DEL_MONIT01_v1.zip',
  credit: 'Copernicus Emergency Management Service (© 2024 European Union), EMSR756 · AOI03 · Delineation Monitoring 01 v1',
};
