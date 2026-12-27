export const TERRACE_TOTAL_FRAMES = 240;
export const TERRACE_REDUCED_FRAME_INDEX = 119; // displays frame_120.webp
export const TERRACE_POSTER_URL = "/media/terrace/poster_18_terrace.jpg";

export function getTerraceFramePath(index: number): string {
  const safeIndex = Number.isFinite(index) ? Math.round(index) : 0;
  const clamped = Math.max(0, Math.min(TERRACE_TOTAL_FRAMES - 1, safeIndex));
  return `/media/terrace/frame_${String(clamped + 1).padStart(3, "0")}.webp`;
}

export function buildTerracePriorityOrder(total: number = TERRACE_TOTAL_FRAMES): number[] {
  const count = Number.isFinite(total) ? Math.floor(total) : 0;
  if (count <= 0) return [];

  const seen = new Uint8Array(count);
  const order: number[] = [];

  const push = (idx: number) => {
    if (idx < 0 || idx >= count || seen[idx]) return;
    seen[idx] = 1;
    order.push(idx);
  };

  // Pass 1: endpoints, then every 24th frame
  push(0);
  push(count - 1);
  for (let i = 0; i < count; i += 24) push(i);

  // Pass 2: every 6th frame
  for (let i = 0; i < count; i += 6) push(i);

  // Pass 3: every 2nd frame
  for (let i = 0; i < count; i += 2) push(i);

  // Pass 4: all remaining frames
  for (let i = 0; i < count; i += 1) push(i);

  return order;
}

export function buildScenicPriorityOrder(total: number, step = 1): number[] {
  const count = Number.isFinite(total) ? Math.floor(total) : 0;
  if (count <= 0) return [];

  const safeStep = Number.isFinite(step) ? Math.max(1, Math.floor(step)) : 1;
  if (safeStep <= 1) {
    return buildTerracePriorityOrder(count);
  }

  const seen = new Uint8Array(count);
  const order: number[] = [];

  const push = (idx: number) => {
    if (idx < 0 || idx >= count || seen[idx]) return;
    seen[idx] = 1;
    order.push(idx);
  };

  // Pass 1: endpoints, then coarse anchors
  push(0);
  push(count - 1);
  const coarseStride = safeStep * 12;
  for (let i = 0; i < count; i += coarseStride) push(i);

  // Pass 2: mid-density stride
  const midStride = safeStep * 3;
  for (let i = 0; i < count; i += midStride) push(i);

  // Pass 3: every `safeStep` frame (endpoint already pushed)
  for (let i = 0; i < count; i += safeStep) push(i);

  return order;
}
