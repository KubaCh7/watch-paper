import { useCallback, useState } from 'react';
import { DEVICES, exportFileName, exportSize } from '../../shared/devices';
import { api } from '../api';
import { getRenderer } from '../render/renderer';
import type { WallpaperState } from '../../shared/state';
import { useStore } from '../store';

export interface ExportNotice {
  kind: 'ok' | 'error';
  text: string;
  path?: string;
}

export function useExport(onExported: (path: string) => void) {
  const { state: current } = useStore();
  const state = current;
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<ExportNotice | null>(null);

  /** Exports the open wallpaper, or `other` (a preset) when given. */
  const exportOne = useCallback(async (other?: WallpaperState) => {
    const state = other ?? current;
    const r = getRenderer();
    if (!r || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const { width, height } = exportSize(state.device, state.exportScale);
      const bytes = await r.renderPng(state, state.device, width, height);
      const format = state.format === 'heic' && api.heicSupported ? 'heic' : 'png';
      const res = await api.exportFile({ defaultName: exportFileName(state.name, state.device, format), format, bytes });
      if (res.ok) {
        setNotice({ kind: 'ok', text: `Exported ${res.path.split(/[\\/]/).pop()}`, path: res.path });
        onExported(res.path);
      } else if (!res.canceled) {
        setNotice({ kind: 'error', text: `Export failed: ${res.error ?? 'unknown error'}` });
      }
    } catch (e) {
      setNotice({ kind: 'error', text: `Export failed: ${(e as Error).message}` });
    } finally {
      setBusy(false);
    }
  }, [current, busy, onExported]);

  const exportZip = useCallback(async () => {
    const r = getRenderer();
    if (!r || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const files = [];
      for (const d of DEVICES) {
        const { width, height } = exportSize(d.id, state.exportScale);
        files.push({ name: exportFileName(state.name, d.id, 'png'), bytes: await r.renderPng(state, d.id, width, height) });
      }
      const res = await api.exportZip({ defaultName: exportFileName(state.name, state.device, 'zip'), files });
      if (res.ok) setNotice({ kind: 'ok', text: `Exported ${files.length} sizes to ${res.path.split(/[\\/]/).pop()}`, path: res.path });
      else if (!res.canceled) setNotice({ kind: 'error', text: `Export failed: ${res.error ?? 'unknown error'}` });
    } catch (e) {
      setNotice({ kind: 'error', text: `Export failed: ${(e as Error).message}` });
    } finally {
      setBusy(false);
    }
  }, [state, busy]);

  return { busy, notice, setNotice, exportOne, exportZip };
}
