import type { LibraryFile } from './library';

export type ThemePref = 'system' | 'light' | 'dark';
export const THEME_PREFS: readonly ThemePref[] = ['system', 'light', 'dark'];

export type MenuCommand =
  | 'undo' | 'redo' | 'export' | 'export-zip' | 'shuffle' | 'import' | 'new' | 'howto'
  | 'theme-system' | 'theme-light' | 'theme-dark';

export interface ExportRequest {
  defaultName: string;
  format: 'png' | 'heic';
  bytes: Uint8Array; // PNG bytes; main converts to HEIC when asked
}

export interface ZipRequest {
  defaultName: string;
  files: { name: string; bytes: Uint8Array }[];
}

export type ExportResult = { ok: true; path: string } | { ok: false; canceled: boolean; error?: string };

export interface ImportedImage {
  id: string;
  name: string;
  dataUrl: string;
}

/** The only surface the renderer gets (window.studio). */
export interface StudioApi {
  platform: string;
  heicSupported: boolean;
  shareSupported: boolean;
  loadLibrary(): Promise<LibraryFile>;
  saveLibrary(lib: LibraryFile): Promise<void>;
  importImage(): Promise<ImportedImage | null>;
  loadImage(id: string): Promise<string | null>;
  exportFile(req: ExportRequest): Promise<ExportResult>;
  exportZip(req: ZipRequest): Promise<ExportResult>;
  /** macOS: open the system share menu (AirDrop) for an exported file. */
  share(path: string): Promise<void>;
  revealInFolder(path: string): Promise<void>;
  onMenu(cb: (cmd: MenuCommand) => void): () => void;
  /** Tell the window (title bar, native dialogs, menu) which appearance to use. */
  setTheme(pref: ThemePref): void;
}
