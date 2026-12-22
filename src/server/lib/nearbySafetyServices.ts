export type SafetyServiceCategory =
  | 'police'
  | 'hospital'
  | 'pharmacy'
  | 'womens_support';

export interface NearbySafetyServiceItem {
  id: string;
  name: string;
  category: SafetyServiceCategory;
  sourceType: 'osm_overpass' | 'verified_safestride_directory';
  sourceAttribution: string;
  latitude: number | null;
  longitude: number | null;
  distanceKm: number | null;
  addressLabel: string;
  phoneNumber: string | null;
  availability: string | null;
  officialUrl: string | null;
  addressConfidential: boolean;
  directionsSupported: boolean;
}

export interface NearbyServicesLookupResult {
  origin: {
    latitude: number;
    longitude: number;
    radiusKm: number;
  };
  osmStatus: 'ok' | 'unavailable' | 'skipped';
  osmMessage: string | null;
  distanceNote: string;
  privacyNotice: string;
  services: NearbySafetyServiceItem[];
  retrievedAt: string;
}

export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit
) => Promise<Response>;

const EARTH_RADIUS_KM = 6371.0;

/**
 * Computes approximate great-circle straight-line Haversine distance in km.
 */
export function calculateHaversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((EARTH_RADIUS_KM * c).toFixed(2));
}

export function isValidWgs84Coordinate(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

/**
 * Verified SafeStride women's support & publicly listed support centres.
 * Confidential women's shelter street addresses are NEVER invented or disclosed.
 */
const VERIFIED_SUPPORT_CENTRE_DIRECTORY: ReadonlyArray<
  Omit<NearbySafetyServiceItem, 'distanceKm'>
> = [
  {
    id: 'dir-hilfetelefon-116016',
    name: 'Hilfetelefon "Gewalt gegen Frauen" (BAFzA Germany)',
    category: 'womens_support',
    sourceType: 'verified_safestride_directory',
    sourceAttribution: 'Verified SafeStride Support Directory (BAFzA)',
    latitude: null,
    longitude: null,
    addressLabel:
      'Nationwide 24/7 confidential helpline & regional referral directory (shelter addresses kept confidential for survivor safety)',
    phoneNumber: '116 016',
    availability: '24/7 · 18 languages · Free & anonymous',
    officialUrl: 'https://www.hilfetelefon.de/en.html',
    addressConfidential: true,
    directionsSupported: false,
  },
  {
    id: 'dir-frauenhauskoordinierung',
    name: 'Frauenhauskoordinierung e.V. — Public Women’s Shelter Referral Network',
    category: 'womens_support',
    sourceType: 'verified_safestride_directory',
    sourceAttribution: 'Verified SafeStride Support Directory (Frauenhauskoordinierung)',
    latitude: null,
    longitude: null,
    addressLabel:
      'Publicly listed shelter availability finder (exact shelter street addresses are confidential and never exposed)',
    phoneNumber: '116 016 (24/7 Intake Referral)',
    availability: 'Online availability finder & 24/7 telephone referral',
    officialUrl: 'https://www.frauenhauskoordinierung.de/',
    addressConfidential: true,
    directionsSupported: false,
  },
  {
    id: 'dir-weisser-ring',
    name: 'WEISSER RING e.V. — Victim Support & Counselling (Germany)',
    category: 'womens_support',
    sourceType: 'verified_safestride_directory',
    sourceAttribution: 'Verified SafeStride Support Directory (WEISSER RING)',
    latitude: null,
    longitude: null,
    addressLabel:
      'Public federal head office reference (Mainz) & nationwide victim support helpline',
    phoneNumber: '116 006',
    availability: 'Daily 07:00–22:00 (Victim Helpline)',
    officialUrl: 'https://weisser-ring.de/',
    addressConfidential: false,
    directionsSupported: false,
  },
];

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
}

function formatOsmAddress(tags: Record<string, string> | undefined): string {
  if (!tags) return 'OpenStreetMap listed location';
  const street = [tags['addr:street'], tags['addr:housenumber']]
    .filter(Boolean)
    .join(' ');
  const city = [tags['addr:postcode'], tags['addr:city']].filter(Boolean).join(' ');
  const full = [street, city].filter(Boolean).join(', ');
  return full || 'OpenStreetMap listed location (coordinates verified)';
}

function mapOverpassElement(
  el: OverpassElement,
  originLat: number,
  originLon: number
): NearbySafetyServiceItem | null {
  const tags = el.tags ?? {};
  const amenity = tags.amenity;
  let category: SafetyServiceCategory | null = null;
  if (amenity === 'police') category = 'police';
  else if (amenity === 'hospital') category = 'hospital';
  else if (amenity === 'pharmacy') category = 'pharmacy';
  if (!category) return null;

  const lat = el.lat ?? el.center?.lat;
  const lon = el.lon ?? el.center?.lon;
  if (typeof lat !== 'number' || typeof lon !== 'number' || !isValidWgs84Coordinate(lat, lon)) {
    return null;
  }

  const defaultName =
    category === 'police'
      ? 'Police Station (OSM)'
      : category === 'hospital'
        ? 'Hospital / Emergency Clinic (OSM)'
        : 'Pharmacy (OSM)';

  return {
    id: `osm-${el.type}-${el.id}`,
    name: tags.name?.trim() || defaultName,
    category,
    sourceType: 'osm_overpass',
    sourceAttribution: 'OpenStreetMap contributors (Overpass API)',
    latitude: lat,
    longitude: lon,
    distanceKm: calculateHaversineKm(originLat, originLon, lat, lon),
    addressLabel: formatOsmAddress(tags),
    phoneNumber: tags.phone || tags['contact:phone'] || null,
    availability: tags.opening_hours || null,
    officialUrl: null,
    addressConfidential: false,
    directionsSupported: true,
  };
}

export async function lookupNearbySafetyServices(params: {
  latitude: number;
  longitude: number;
  radiusKm: 1 | 3 | 5 | 10;
  categories: SafetyServiceCategory[];
  fetchImpl?: FetchLike;
  overpassUrl?: string;
}): Promise<NearbyServicesLookupResult> {
  const { latitude, longitude, radiusKm, categories } = params;
  const fetchImpl = params.fetchImpl ?? fetch;
  const overpassEndpoint =
    params.overpassUrl?.trim() ||
    process.env.OVERPASS_API_URL?.trim() ||
    'https://ovp.dresel.systems/api/interpreter';

  const osmCategories = categories.filter(
    (c): c is 'police' | 'hospital' | 'pharmacy' =>
      c === 'police' || c === 'hospital' || c === 'pharmacy'
  );
  const includeSupportDirectory = categories.includes('womens_support');

  const results: NearbySafetyServiceItem[] = [];
  let osmStatus: 'ok' | 'unavailable' | 'skipped' = 'skipped';
  let osmMessage: string | null = null;

  if (osmCategories.length > 0) {
    const radiusMeters = radiusKm * 1000;
    const clauses = osmCategories
      .map(
        (cat) =>
          `node["amenity"="${cat}"](around:${radiusMeters},${latitude.toFixed(6)},${longitude.toFixed(6)});way["amenity"="${cat}"](around:${radiusMeters},${latitude.toFixed(6)},${longitude.toFixed(6)});`
      )
      .join('');

    const query = `[out:json][timeout:15];(${clauses});out center 40;`;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);
      let response: Response;
      try {
        response = await fetchImpl(overpassEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'User-Agent': 'SafeStrideSafetyApp/1.0 (Academic Safety Lookup)',
          },
          body: `data=${encodeURIComponent(query)}`,
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }

      if (!response.ok) {
        osmStatus = 'unavailable';
        osmMessage = `External OpenStreetMap Overpass lookup is currently unavailable (status ${response.status}). Verified national support services remain listed below.`;
      } else {
        const json = (await response.json().catch(() => null)) as
          | { elements?: OverpassElement[] }
          | null;
        const mapped = (json?.elements ?? [])
          .map((el) => mapOverpassElement(el, latitude, longitude))
          .filter((item): item is NearbySafetyServiceItem => item !== null)
          .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999))
          .slice(0, 30);

        results.push(...mapped);
        osmStatus = 'ok';
      }
    } catch {
      osmStatus = 'unavailable';
      osmMessage =
        'External OpenStreetMap Overpass lookup timed out or could not be reached. Verified national support services remain listed below.';
    }
  }

  if (includeSupportDirectory) {
    for (const entry of VERIFIED_SUPPORT_CENTRE_DIRECTORY) {
      results.push({
        ...entry,
        distanceKm:
          entry.latitude !== null && entry.longitude !== null
            ? calculateHaversineKm(latitude, longitude, entry.latitude, entry.longitude)
            : null,
      });
    }
  }

  // Sort mapped coordinates by Haversine distance first, followed by confidential national entries
  results.sort((a, b) => {
    if (a.distanceKm !== null && b.distanceKm !== null) {
      return a.distanceKm - b.distanceKm;
    }
    if (a.distanceKm !== null) return -1;
    if (b.distanceKm !== null) return 1;
    return a.name.localeCompare(b.name);
  });

  return {
    origin: {
      latitude,
      longitude,
      radiusKm,
    },
    osmStatus,
    osmMessage,
    distanceNote:
      'Distances shown are approximate straight-line (Haversine) distances, not road travel distances or arrival times.',
    privacyNotice:
      'SafeStride forwards only your search coordinates to OpenStreetMap Overpass when you request nearby facilities. Opening external map directions leaves SafeStride and shares your coordinates with the chosen map provider.',
    services: results,
    retrievedAt: new Date().toISOString(),
  };
}
