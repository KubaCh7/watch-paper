import { contextBridge, ipcRenderer } from 'electron';
import type { MenuCommand, StudioApi } from '../shared/ipc';

const api: StudioApi = {
  platform: process.platform,
  heicSupported: process.platform === 'darwin',
  shareSupported: process.platform === 'darwin',
  loadLibrary: () => ipcRenderer.invoke('library:load'),
  saveLibrary: (lib) => ipcRenderer.invoke('library:save', lib),
  importImage: () => ipcRenderer.invoke('image:import'),
  loadImage: (id) => ipcRenderer.invoke('image:load', id),
  exportFile: (req) => ipcRenderer.invoke('export:file', req),
  exportZip: (req) => ipcRenderer.invoke('export:zip', req),
  share: (path) => ipcRenderer.invoke('export:share', path),
  revealInFolder: (path) => ipcRenderer.invoke('export:reveal', path),
  setTheme: (pref) => ipcRenderer.send('theme:set', pref),
  onMenu: (cb) => {
    const listener = (_: unknown, cmd: MenuCommand) => cb(cmd);
    ipcRenderer.on('menu', listener);
    return () => ipcRenderer.removeListener('menu', listener);
  },
};

contextBridge.exposeInMainWorld('studio', api);
