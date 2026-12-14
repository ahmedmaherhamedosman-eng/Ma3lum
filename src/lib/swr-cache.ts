// Stale-while-revalidate cache: render last known data instantly on repeat
// visits, then refresh from Supabase in the background.
const PREFIX = "ma3lum-cache:";
const MAX_AGE_MS = 10 * 60 * 1000;

export function readCache<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const { at, data } = JSON.parse(raw) as { at: number; data: T };
    if (Date.now() - at > MAX_AGE_MS) return null;
    return data;
  } catch {
    return null;
  }
}

export function writeCache<T>(key: string, data: T) {
  try {
    sessionStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), data }));
  } catch {
    /* storage full / unavailable */
  }
}
