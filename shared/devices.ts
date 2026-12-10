// Apple Watch display sizes in native pixels.
// Source: Apple HIG "Layout" (watchOS device screen sizes) and apple.com tech specs
// (Ultra 3: 422 x 514 px). Checked 2026-12. Points = pixels / 2.
export interface Device {
  id: DeviceId;
  label: string; // shown in UI
  models: string; // which watches
  width: number; // native px
  height: number; // native px
  /** Display corner radius as a fraction of width (approximation of the rounded display). */
  cornerRatio: number;
}

export type DeviceId = '40' | '41' | '42' | '44' | '45' | '46' | '49' | '49u3';

export const DEVICES: Device[] = [
  { id: '40', label: '40 mm', models: 'Series 4-6, SE', width: 324, height: 394, cornerRatio: 0.2 },
  { id: '41', label: '41 mm', models: 'Series 7-9', width: 352, height: 430, cornerRatio: 0.22 },
  { id: '42', label: '42 mm', models: 'Series 10-11', width: 374, height: 446, cornerRatio: 0.23 },
  { id: '44', label: '44 mm', models: 'Series 4-6, SE', width: 368, height: 448, cornerRatio: 0.2 },
  { id: '45', label: '45 mm', models: 'Series 7-9', width: 396, height: 484, cornerRatio: 0.22 },
  { id: '46', label: '46 mm', models: 'Series 10-11', width: 416, height: 496, cornerRatio: 0.23 },
  { id: '49', label: 'Ultra 49 mm', models: 'Ultra, Ultra 2', width: 410, height: 502, cornerRatio: 0.17 },
  { id: '49u3', label: 'Ultra 3 49 mm', models: 'Ultra 3', width: 422, height: 514, cornerRatio: 0.18 },
];

export function getDevice(id: DeviceId): Device {
  const d = DEVICES.find((x) => x.id === id);
  if (!d) throw new Error(`Unknown device ${id}`);
  return d;
}

export type ExportScale = 1 | 2;

/** Pixel size of an exported file. */
export function exportSize(id: DeviceId, scale: ExportScale): { width: number; height: number } {
  const d = getDevice(id);
  return { width: d.width * scale, height: d.height * scale };
}

export function slug(s: string): string {
  const out = s
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'L')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return out || 'wallpaper';
}

export function deviceFileSlug(id: DeviceId): string {
  const d = getDevice(id);
  return slug(d.label);
}

/** "Night Aurora" + 46 -> "night-aurora-46-mm.png" */
export function exportFileName(name: string, id: DeviceId, ext: 'png' | 'heic' | 'zip'): string {
  if (ext === 'zip') return `${slug(name)}-all-sizes.zip`;
  return `${slug(name)}-${deviceFileSlug(id)}.${ext}`;
}
