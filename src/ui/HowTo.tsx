import { useEffect, useRef, useState } from 'react';
import { api, isMac } from '../api';
import { CloseIcon, FolderIcon, ShareIcon } from './icons';

interface Props {
  open: boolean;
  onClose: () => void;
  exportedPath: string | null;
}

export function HowTo({ open, onClose, exportedPath }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const fileName = exportedPath?.split(/[\\/]/).pop();
  const [auto, setAuto] = useState(() => localStorage.getItem('wws-hide-howto') !== '1');
  const setAutoPref = (v: boolean) => {
    setAuto(v);
    localStorage.setItem('wws-hide-howto', v ? '0' : '1');
  };

  return (
    <dialog ref={ref} className="dialog" aria-labelledby="howto-title" onClose={onClose} onCancel={onClose}>
      <div className="dialog-head">
        <h2 id="howto-title">Set it as your watch face</h2>
        <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
          <CloseIcon />
        </button>
      </div>
      {fileName && (
        <p className="dialog-file">
          Exported <span className="mono">{fileName}</span>
        </p>
      )}
      <p className="note">
        Apple does not let any app install a watch face on its own. The last steps happen on your iPhone and take about a minute.
      </p>
      <ol className="steps">
        <li>
          <strong>Send it to your iPhone with AirDrop.</strong>{' '}
          {isMac ? 'Use Share below, pick AirDrop, then your iPhone. It lands in Photos.' : 'AirDrop needs a Mac. On Windows use iCloud Photos (below), or send the file to yourself.'}
        </li>
        <li>
          <strong>Open Photos</strong> on the iPhone and open the image.
        </li>
        <li>
          <strong>Tap Share, then Create Watch Face, then Photos Watch Face.</strong>
        </li>
        <li>
          <strong>Pick the time position and complications</strong> to match the layout you designed (top or bottom), so the time sits on the
          quiet part of the wallpaper.
        </li>
        <li>
          <strong>Tap Add.</strong> The face appears on your Apple Watch.
        </li>
      </ol>
      <p className="note">
        Instead of AirDrop: with iCloud Photos turned on, add the file to Photos on your {isMac ? 'Mac' : 'computer (iCloud for Windows or icloud.com)'}, wait
        for it to sync, and continue from step 2.
      </p>
      <div className="dialog-actions">
        <label className="check">
          <input type="checkbox" checked={auto} onChange={(e) => setAutoPref(e.target.checked)} />
          Show after every export
        </label>
        <span className="grow" />
        {exportedPath && api.platform !== 'browser' && (
          <button type="button" className="btn btn-secondary" onClick={() => api.revealInFolder(exportedPath)}>
            <FolderIcon /> {isMac ? 'Show in Finder' : 'Show in folder'}
          </button>
        )}
        {exportedPath && api.shareSupported && (
          <button type="button" className="btn btn-secondary" onClick={() => api.share(exportedPath)}>
            <ShareIcon /> Share
          </button>
        )}
        <button type="button" className="btn btn-primary" onClick={onClose}>
          Done
        </button>
      </div>
    </dialog>
  );
}
