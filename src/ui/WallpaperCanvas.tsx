import { useEffect, useId, useRef, useState } from 'react';
import type { DeviceId } from '../../shared/devices';
import { serializeState, type WallpaperState } from '../../shared/state';
import { getRenderer } from '../render/renderer';
import { cancelRender, requestRender } from '../render/scheduler';
import { useStore } from '../store';

interface Props {
  state: WallpaperState;
  device: DeviceId;
  width: number; // CSS px
  height: number; // CSS px
  priority?: number;
  className?: string;
  /** Upper bound for backing pixels per CSS pixel. */
  maxDpr?: number;
  label?: string;
}

/** A canvas showing `state` rendered for `device`. Rendering goes through the shared queue. */
export function WallpaperCanvas({ state, device, width, height, priority = 0, className, maxDpr = 2, label }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const key = useId();
  const { imageVersion } = useStore();
  const [ready, setReady] = useState(false);
  const json = serializeState(state);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const w = Math.max(1, Math.round(width * dpr));
    const h = Math.max(1, Math.round(height * dpr));
    requestRender(
      key,
      () => {
        const r = getRenderer();
        if (!r) return;
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        r.renderTo(canvas, state, device);
        setReady(true);
      },
      priority,
    );
    return () => cancelRender(key);
    // json captures every field of state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [json, device, width, height, priority, maxDpr, imageVersion]);

  return (
    <canvas
      ref={ref}
      className={className}
      data-ready={ready}
      style={{ width, height }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
