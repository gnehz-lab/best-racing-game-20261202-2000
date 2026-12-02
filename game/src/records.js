// Personal best lap per track and car, kept in localStorage (silently skipped if it is unavailable).
const KEY = 'sundown-circuit-records-v1';

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}

export function getBest(trackId) { return load()[trackId] ?? null; }

export function submitBest(trackId, time) {
  const all = load();
  if (all[trackId] != null && all[trackId] <= time) return false;
  all[trackId] = time;
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage unavailable */ }
  return true;
}
