import type { ExportResult, MenuCommand, StudioApi } from '../shared/ipc';
import { normalizeLibrary } from '../shared/library';

declare global {
  interface Window {
    studio?: StudioApi;
    __studioSmoke?: () => unknown;
  }
}

/** Browser fallback so the renderer can run in a plain tab (dev, screenshots). */
function browserApi(): StudioApi {
  const KEY = 'wws-library';
  const download = (name: string, bytes: Uint8Array, type: string): ExportResult => {
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { ok: true, path: name };
  };
  return {
    platform: 'browser',
    heicSupported: false,
    shareSupported: false,
    loadLibrary: async () => normalizeLibrary(JSON.parse(localStorage.getItem(KEY) ?? '{}')),
    saveLibrary: async (lib) => localStorage.setItem(KEY, JSON.stringify(lib)),
    importImage: () =>
      new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/png,image/jpeg,image/webp';
        input.onchange = () => {
          const f = input.files?.[0];
          if (!f) return resolve(null);
          const r = new FileReader();
          r.onload = () => {
            const ext = f.type === 'image/png' ? 'png' : f.type === 'image/webp' ? 'webp' : 'jpg';
            const id = `${crypto.randomUUID()}.${ext}`;
            sessionStorage.setItem(id, String(r.result));
            resolve({ id, name: f.name.replace(/\.[^.]+$/, ''), dataUrl: String(r.result) });
          };
          r.readAsDataURL(f);
        };
        input.click();
      }),
    loadImage: async (id) => sessionStorage.getItem(id),
    exportFile: async (req) => download(req.defaultName, req.bytes, 'image/png'),
    exportZip: async (req) => {
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      for (const f of req.files) zip.file(f.name, f.bytes);
      return download(req.defaultName, await zip.generateAsync({ type: 'uint8array' }), 'application/zip');
    },
    share: async () => {},
    revealInFolder: async () => {},
    onMenu: (_cb: (cmd: MenuCommand) => void) => () => {},
    setTheme: () => {},
  };
}

export const api: StudioApi = window.studio ?? browserApi();
export const isMac = api.platform === 'darwin';
export const modKey = isMac ? '⌘' : 'Ctrl+';
