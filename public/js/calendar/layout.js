/* Where the 24 doors sit, packed by hand like a real advent calendar: two big doors (2x2), five
 * long ones (2x1 or 1x2), seventeen small ones. Day numbers are scattered, with 1 on a big door
 * so the first one opened is a good one. A wide screen gets a 7 by 5 grid; a tall one (a phone
 * held upright) gets 5 by 7 with the same door shapes, so every room keeps its proportions.
 * The choice is made once at load; main.js reloads if the screen turns. ?portrait / ?landscape force it. */

const q = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);
export const PORTRAIT = q.has('portrait') || (!q.has('landscape') && typeof matchMedia !== 'undefined'
  && matchMedia('(orientation: portrait)').matches);

export const COLS = PORTRAIT ? 5 : 7, ROWS = PORTRAIT ? 7 : 5;
export const PITCH = 1.2;   // world units from one cell to the next
export const GAP = 0.16;    // panel left between two holes
export const MARGIN = 0.52; // panel left round the outside
export const DEPTH = 1.7;   // the box, front to back
export const PANEL = 0.12;  // front panel thickness, before its bevel

const WIDE = [
  { day: 24, col: 0, row: 0, w: 2, h: 2 },
  { day: 7, col: 2, row: 0, w: 1, h: 1 },
  { day: 15, col: 3, row: 0, w: 1, h: 1 },
  { day: 10, col: 4, row: 0, w: 2, h: 1 },
  { day: 19, col: 6, row: 0, w: 1, h: 2 },
  { day: 3, col: 2, row: 1, w: 1, h: 1 },
  { day: 21, col: 3, row: 1, w: 1, h: 1 },
  { day: 12, col: 4, row: 1, w: 1, h: 1 },
  { day: 5, col: 5, row: 1, w: 1, h: 1 },
  { day: 17, col: 0, row: 2, w: 1, h: 1 },
  { day: 9, col: 1, row: 2, w: 1, h: 1 },
  { day: 2, col: 2, row: 2, w: 2, h: 1 },
  { day: 22, col: 4, row: 2, w: 1, h: 1 },
  { day: 1, col: 5, row: 2, w: 2, h: 2 },
  { day: 14, col: 0, row: 3, w: 1, h: 2 },
  { day: 6, col: 1, row: 3, w: 1, h: 1 },
  { day: 18, col: 2, row: 3, w: 1, h: 1 },
  { day: 11, col: 3, row: 3, w: 1, h: 1 },
  { day: 4, col: 4, row: 3, w: 1, h: 1 },
  { day: 20, col: 1, row: 4, w: 1, h: 1 },
  { day: 8, col: 2, row: 4, w: 2, h: 1 },
  { day: 16, col: 4, row: 4, w: 1, h: 1 },
  { day: 23, col: 5, row: 4, w: 1, h: 1 },
  { day: 13, col: 6, row: 4, w: 1, h: 1 },
];

const TALL = [
  { day: 24, col: 0, row: 0, w: 2, h: 2 },
  { day: 7, col: 2, row: 0, w: 1, h: 1 },
  { day: 15, col: 3, row: 0, w: 1, h: 1 },
  { day: 19, col: 4, row: 0, w: 1, h: 2 },
  { day: 3, col: 2, row: 1, w: 1, h: 1 },
  { day: 21, col: 3, row: 1, w: 1, h: 1 },
  { day: 10, col: 0, row: 2, w: 2, h: 1 },
  { day: 12, col: 2, row: 2, w: 1, h: 1 },
  { day: 5, col: 3, row: 2, w: 1, h: 1 },
  { day: 17, col: 4, row: 2, w: 1, h: 1 },
  { day: 9, col: 0, row: 3, w: 1, h: 1 },
  { day: 22, col: 1, row: 3, w: 1, h: 1 },
  { day: 6, col: 2, row: 3, w: 1, h: 1 },
  { day: 1, col: 3, row: 3, w: 2, h: 2 },
  { day: 14, col: 0, row: 4, w: 1, h: 2 },
  { day: 18, col: 1, row: 4, w: 1, h: 1 },
  { day: 11, col: 2, row: 4, w: 1, h: 1 },
  { day: 2, col: 1, row: 5, w: 2, h: 1 },
  { day: 4, col: 3, row: 5, w: 1, h: 1 },
  { day: 20, col: 4, row: 5, w: 1, h: 1 },
  { day: 16, col: 0, row: 6, w: 1, h: 1 },
  { day: 8, col: 1, row: 6, w: 2, h: 1 },
  { day: 23, col: 3, row: 6, w: 1, h: 1 },
  { day: 13, col: 4, row: 6, w: 1, h: 1 },
];

export const DOORS = PORTRAIT ? TALL : WIDE;

export const GRID_W = COLS * PITCH - GAP;
export const GRID_H = ROWS * PITCH - GAP;
export const BOX_W = GRID_W + 2 * MARGIN;
export const BOX_H = GRID_H + 2 * MARGIN;

/** A door's hole in box space: centre x, y and its width and height. */
export function holeOf(d) {
  const w = d.w * PITCH - GAP, h = d.h * PITCH - GAP;
  const x = -GRID_W / 2 + d.col * PITCH + w / 2;
  const y = GRID_H / 2 - d.row * PITCH - h / 2;
  return { x, y, w, h };
}

/* Sanity check at load: in both layouts every cell covered once, every day once, same shapes. */
for (const [L, cols, rows] of [[WIDE, 7, 5], [TALL, 5, 7]]) {
  const seen = new Set(), days = new Set();
  for (const d of L) {
    days.add(d.day);
    const w = WIDE.find((x) => x.day === d.day);
    if (w.w !== d.w || w.h !== d.h) throw new Error(`layout: day ${d.day} changes shape`);
    for (let c = d.col; c < d.col + d.w; c++) for (let r = d.row; r < d.row + d.h; r++) {
      const k = `${c},${r}`;
      if (c >= cols || r >= rows || seen.has(k)) throw new Error(`layout: cell ${k} outside or used twice`);
      seen.add(k);
    }
  }
  if (seen.size !== cols * rows || days.size !== 24) throw new Error('layout: cells or days missing');
}
