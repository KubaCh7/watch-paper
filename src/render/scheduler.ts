// Coalesces render requests into animation frames. Higher priority first; low-priority
// work (thumbnails) yields once the frame budget is spent so dragging stays smooth.
type Job = { run: () => void; priority: number };

const jobs = new Map<string, Job>();
let scheduled = false;
const listeners = new Set<(pending: number) => void>();

function notify() {
  for (const l of listeners) l(jobs.size);
}

function frame() {
  scheduled = false;
  const start = performance.now();
  const ordered = [...jobs.entries()].sort((a, b) => b[1].priority - a[1].priority);
  for (const [key, job] of ordered) {
    if (job.priority < 10 && performance.now() - start > 12) break;
    jobs.delete(key);
    try {
      job.run();
    } catch (e) {
      console.error('[render]', key, e);
    }
  }
  if (jobs.size) schedule();
  notify();
}

function schedule() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(frame);
}

export function requestRender(key: string, run: () => void, priority = 0) {
  jobs.set(key, { run, priority });
  schedule();
  notify();
}

export function cancelRender(key: string) {
  jobs.delete(key);
}

export function onPending(cb: (pending: number) => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
