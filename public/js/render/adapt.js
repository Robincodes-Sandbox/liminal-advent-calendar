/* Quality follows the frame time. Every two seconds the 95th percentile of that window's frame
 * intervals is checked against the display's own refresh interval (taken from the fastest tenth of
 * frames seen). Two windows in a row well over it step a tier down; keeping up for ten seconds steps
 * one up, but after a drop the next step up waits, twice as long each time, so it settles instead
 * of flapping. A step up that holds for a minute halves that wait again.
 * Pure: give it each frame's timestamp in ms; it calls getTier and setTier. */
export const ORDER = ['low', 'medium', 'high'];

export function makeAdapter(getTier, setTier) {
  let win = [], last = 0, good = 0, bad = 0, lastDrop = 0, lastUp = 0, holdUntil = 0, backoff = 15000, refresh = 1000 / 60, prev = 0, p95 = 0;
  const log = [];
  const step = (now, to) => { setTier(to); log.push({ at: Math.round(now), to, p95: +p95.toFixed(1) }); good = 0; };
  const tick = (now) => {
    const dt = prev ? now - prev : 0;
    prev = now;
    if (!dt || dt > 250 || now < 3000) return; // a hidden tab or a stall is no measure
    win.push(dt);
    if (now - last < 2000) return;
    last = now;
    const s = win.sort((a, b) => a - b);
    win = [];
    if (s.length < 20) return;
    refresh = Math.min(refresh, s[Math.floor(s.length * 0.1)]);
    p95 = s[Math.floor(0.95 * (s.length - 1))];
    const i = ORDER.indexOf(getTier());
    if (lastUp > lastDrop && now - lastUp > 60000 && backoff > 15000) { backoff /= 2; lastUp = now; }
    if (p95 > Math.max(refresh * 1.35, 20)) {
      if (++bad >= 2 && i > 0) { step(now, ORDER[i - 1]); holdUntil = now + backoff; backoff *= 2; lastDrop = now; bad = 0; }
      good = 0;
      return;
    }
    bad = 0;
    if (p95 < Math.max(refresh * 1.25, 17)) { // 60 Hz or better counts as keeping up
      good += 2;
      if (good >= 10 && i < ORDER.length - 1 && now > holdUntil) { step(now, ORDER[i + 1]); lastUp = now; }
    } else good = 0;
  };
  tick.pause = () => { prev = 0; }; // the page drew slowly on purpose (main.js idle): the next gap is no measure
  tick.probe = () => ({ log, p95: +p95.toFixed(1), refresh: +refresh.toFixed(1), good, holdUntil: Math.round(holdUntil) });
  return tick;
}
