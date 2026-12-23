const ENDPOINT = 'https://places.googleapis.com/v1/places:searchText';
const BOUNDS = { low: { latitude: 24.6, longitude: 121.2 }, high: { latitude: 25.4, longitude: 122.1 } };

const inBounds = p => p && p.latitude > BOUNDS.low.latitude && p.latitude < BOUNDS.high.latitude
  && p.longitude > BOUNDS.low.longitude && p.longitude < BOUNDS.high.longitude;

// Finds a hotel, address or landmark in greater Taipei with Google Places Text Search (New).
// Results are returned to the caller only; nothing is logged or stored here.
export async function findPlace({ query, locale }, { apiKey = process.env.GOOGLE_MAPS_API_KEY, fetchImpl = fetch, signal } = {}) {
  const response = await fetchImpl(ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'places.displayName,places.location',
    },
    body: JSON.stringify({
      textQuery: query,
      languageCode: locale === 'en' ? 'en' : 'zh-TW',
      regionCode: 'TW',
      pageSize: 5,
      locationBias: { rectangle: BOUNDS },
    }),
    signal,
  });
  if (!response.ok) throw Object.assign(new Error('Place search failed'), { status: response.status });
  const { places = [] } = await response.json();
  const hit = places.find(p => inBounds(p.location));
  return hit ? { name: hit.displayName?.text || query, lat: hit.location.latitude, lng: hit.location.longitude } : null;
}
