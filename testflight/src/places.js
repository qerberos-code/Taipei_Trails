export const PLACE_API = 'https://trails.angus-chen.com/api/place';
// Google allows coordinates to be cached for at most 30 days.
export const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const inTaipei = (p) => p.latitude > 24.6 && p.latitude < 25.4 && p.longitude > 121.2 && p.longitude < 122.1;
const namesTaipei = (q) => /taipei|台北|臺北|新北/i.test(q);

async function searchGoogle(query, locale, fetchImpl) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetchImpl(PLACE_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, locale }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`Place search ${res.status}`);
    return (await res.json()).place;
  } finally { clearTimeout(timer); }
}

// Google place search first (finds hotels by name), then the phone's own address geocoder.
// Returns an origin or null. Throws only when neither lookup could run.
export async function findPlace(query, { locale, geocode, fetchImpl = fetch, now = Date.now() }) {
  const q = query.trim();
  let ran = false, error;
  try {
    const p = await searchGoogle(q, locale, fetchImpl);
    ran = true;
    if (p) return { custom: q, label: p.name, google: true, at: now, lat: p.lat, lng: p.lng };
  } catch (e) { error = e; }
  try {
    const hits = await geocode(namesTaipei(q) ? q : `${q}, Taipei, Taiwan`);
    ran = true;
    const h = hits.find(inTaipei);
    if (h) return { custom: q, lat: h.latitude, lng: h.longitude };
  } catch (e) { error = e; }
  if (!ran) throw error;
  return null;
}

// What may be kept on the phone: the user's own words and short-lived coordinates, not Google's place name.
export function toStored(s) {
  if (!s.origin?.google) return s;
  const { label, ...origin } = s.origin;
  return { ...s, origin };
}

export function fromStored(saved, defaults, now = Date.now()) {
  const s = { ...defaults, ...saved };
  if (s.origin?.google && !(now - s.origin.at < MAX_AGE_MS)) s.origin = defaults.origin;
  return s;
}
