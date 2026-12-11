import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Compass,
  ExternalLink,
  Hospital,
  Loader2,
  MapPin,
  Phone,
  Pill,
  RefreshCw,
  Shield,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type {
  NearbySafetyServiceRecord,
  NearbySafetyServicesResponse,
  SafetyServiceCategory,
} from '../../types/safestride';

interface NearbyServicesPanelProps {
  latitude: number | null;
  longitude: number | null;
  onServicesLoaded?: (services: NearbySafetyServiceRecord[]) => void;
}

const RADIUS_OPTIONS: Array<1 | 3 | 5 | 10> = [1, 3, 5, 10];

const CATEGORY_META: Array<{
  id: SafetyServiceCategory;
  label: string;
  badgeClass: string;
}> = [
  {
    id: 'police',
    label: 'Police Stations',
    badgeClass:
      'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
  },
  {
    id: 'hospital',
    label: 'Hospitals & Clinics',
    badgeClass:
      'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800',
  },
  {
    id: 'pharmacy',
    label: 'Pharmacies',
    badgeClass:
      'bg-emerald-50 dark:bg-emerald-950/40 text-[#15803D] dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
  {
    id: 'womens_support',
    label: 'Women’s Support Centres',
    badgeClass:
      'bg-[#F5F3FF] dark:bg-[#2D2047] text-[#6D28D9] dark:text-[#C4B5FD] border-[#DDD6FE] dark:border-[#3B2B5E]',
  },
];

const AUTO_REFETCH_DISTANCE_METERS = 250;

export interface NearbyQueryKey {
  latitude: number;
  longitude: number;
  radiusKm: number;
  categoriesKey: string;
}

export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6_371_000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function buildNearbyQueryKey(
  latitude: number,
  longitude: number,
  radiusKm: number,
  selectedCategories: readonly SafetyServiceCategory[]
): NearbyQueryKey {
  return {
    latitude,
    longitude,
    radiusKm,
    categoriesKey: [...selectedCategories].sort().join(','),
  };
}

export function nearbyQuerySignature(key: NearbyQueryKey): string {
  return `${key.latitude}:${key.longitude}:${key.radiusKm}:${key.categoriesKey}`;
}

export function shouldAutoFetchNearby(params: {
  latitude: number | null;
  longitude: number | null;
  radiusKm: number;
  selectedCategories: readonly SafetyServiceCategory[];
  lastSuccessKey: NearbyQueryKey | null;
  lastFailedSignature: string | null;
  inFlightSignature: string | null;
}): boolean {
  const {
    latitude,
    longitude,
    radiusKm,
    selectedCategories,
    lastSuccessKey,
    lastFailedSignature,
    inFlightSignature,
  } = params;

  if (latitude === null || longitude === null || selectedCategories.length === 0) {
    return false;
  }

  const currentKey = buildNearbyQueryKey(
    latitude,
    longitude,
    radiusKm,
    selectedCategories
  );
  const sig = nearbyQuerySignature(currentKey);

  if (inFlightSignature === sig || lastFailedSignature === sig) {
    return false;
  }

  if (!lastSuccessKey) {
    return true;
  }

  return (
    lastSuccessKey.radiusKm !== currentKey.radiusKm ||
    lastSuccessKey.categoriesKey !== currentKey.categoriesKey ||
    haversineMeters(
      lastSuccessKey.latitude,
      lastSuccessKey.longitude,
      currentKey.latitude,
      currentKey.longitude
    ) >= AUTO_REFETCH_DISTANCE_METERS
  );
}

function CategoryIcon({ category }: { category: SafetyServiceCategory }) {
  switch (category) {
    case 'police':
      return <Shield className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />;
    case 'hospital':
      return <Hospital className="w-4 h-4 text-red-600 dark:text-red-400" aria-hidden="true" />;
    case 'pharmacy':
      return <Pill className="w-4 h-4 text-[#15803D] dark:text-emerald-400" aria-hidden="true" />;
    default:
      return <ShieldAlert className="w-4 h-4 text-[#6D28D9] dark:text-[#A78BFA]" aria-hidden="true" />;
  }
}

export function NearbyServicesPanel({
  latitude,
  longitude,
  onServicesLoaded,
}: NearbyServicesPanelProps) {
  const { session, handleSessionExpired } = useAuth();
  const [radiusKm, setRadiusKm] = useState<1 | 3 | 5 | 10>(3);
  const [selectedCategories, setSelectedCategories] = useState<SafetyServiceCategory[]>([
    'police',
    'hospital',
    'pharmacy',
    'womens_support',
  ]);
  const [data, setData] = useState<NearbySafetyServicesResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingDirectionsService, setPendingDirectionsService] =
    useState<NearbySafetyServiceRecord | null>(null);
  const fetchSeqRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const lastSuccessKeyRef = useRef<NearbyQueryKey | null>(null);
  const lastFailedSignatureRef = useRef<string | null>(null);
  const inFlightSignatureRef = useRef<string | null>(null);
  const onServicesLoadedRef = useRef(onServicesLoaded);
  onServicesLoadedRef.current = onServicesLoaded;

  const toggleCategory = (cat: SafetyServiceCategory) => {
    setSelectedCategories((prev) => {
      if (prev.includes(cat)) {
        return prev.length > 1 ? prev.filter((item) => item !== cat) : prev;
      }
      return [...prev, cat];
    });
  };

  const fetchNearby = useCallback(
    async (options?: { manual?: boolean }) => {
      if (
        latitude === null ||
        longitude === null ||
        !session?.access_token ||
        selectedCategories.length === 0
      ) {
        return;
      }

      const queryKey = buildNearbyQueryKey(
        latitude,
        longitude,
        radiusKm,
        selectedCategories
      );
      const querySig = nearbyQuerySignature(queryKey);

      if (!options?.manual && inFlightSignatureRef.current === querySig) {
        return;
      }

      lastFailedSignatureRef.current = null;
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      inFlightSignatureRef.current = querySig;
      const seq = ++fetchSeqRef.current;

      setLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams({
          lat: String(latitude),
          lng: String(longitude),
          radiusKm: String(radiusKm),
          categories: selectedCategories.join(','),
        });

        const res = await fetch(`/api/safety-services/nearby?${params.toString()}`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
          signal: controller.signal,
        });

        if (seq !== fetchSeqRef.current || controller.signal.aborted) return;

        if (res.status === 401) {
          lastFailedSignatureRef.current = querySig;
          await handleSessionExpired();
          return;
        }

        const json = (await res.json().catch(() => null)) as
          | (NearbySafetyServicesResponse & { error?: string })
          | null;

        if (seq !== fetchSeqRef.current || controller.signal.aborted) return;

        if (!res.ok || !json || !Array.isArray(json.services)) {
          lastFailedSignatureRef.current = querySig;
          setError(json?.error || 'Unable to load nearby assistance services right now.');
          return;
        }

        lastSuccessKeyRef.current = queryKey;
        lastFailedSignatureRef.current = null;
        setData(json);
        onServicesLoadedRef.current?.(json.services);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        if (seq === fetchSeqRef.current) {
          lastFailedSignatureRef.current = querySig;
          setError('Connection issue while querying nearby safety services.');
        }
      } finally {
        if (seq === fetchSeqRef.current) {
          inFlightSignatureRef.current = null;
          setLoading(false);
        }
      }
    },
    [
      handleSessionExpired,
      latitude,
      longitude,
      radiusKm,
      selectedCategories,
      session?.access_token,
    ]
  );

  useEffect(() => {
    if (!session?.access_token) {
      return;
    }

    if (
      shouldAutoFetchNearby({
        latitude,
        longitude,
        radiusKm,
        selectedCategories,
        lastSuccessKey: lastSuccessKeyRef.current,
        lastFailedSignature: lastFailedSignatureRef.current,
        inFlightSignature: inFlightSignatureRef.current,
      })
    ) {
      void fetchNearby();
    }
  }, [fetchNearby, latitude, longitude, radiusKm, selectedCategories, session?.access_token]);

  useEffect(() => {
    return () => {
      inFlightSignatureRef.current = null;
      fetchSeqRef.current += 1;
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!pendingDirectionsService) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPendingDirectionsService(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingDirectionsService]);

  const buildExternalDirectionsUrl = (svc: NearbySafetyServiceRecord): string | null => {
    if (
      latitude === null ||
      longitude === null ||
      svc.latitude === null ||
      svc.longitude === null ||
      svc.addressConfidential
    ) {
      return null;
    }
    return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&route=${encodeURIComponent(
      `${latitude},${longitude};${svc.latitude},${svc.longitude}`
    )}`;
  };

  return (
    <section className="rounded-2xl bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] p-6 sm:p-8 space-y-5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#1E293B] dark:text-white">
            Nearby Assistance Services
          </h2>
          <p className="text-sm text-[#475569] dark:text-[#C4B5FD]">
            Publicly listed police stations, hospitals, pharmacies, and verified women’s
            support resources near your current position.
          </p>
        </div>

        <button
          type="button"
          disabled={loading || latitude === null || longitude === null}
          onClick={() => void fetchNearby({ manual: true })}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF] dark:bg-[#160F24] text-xs font-semibold text-[#1E293B] dark:text-white disabled:opacity-50 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Nearby</span>
        </button>
      </div>

      {/* Radius & Category Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-xl bg-[#F5F3FF] dark:bg-[#160F24] border border-[#DDD6FE] dark:border-[#3B2B5E] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#1E293B] dark:text-white mr-1">
            Search Radius:
          </span>
          {RADIUS_OPTIONS.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={radiusKm === r}
              onClick={() => setRadiusKm(r)}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer ${
                radiusKm === r
                  ? 'bg-[#6D28D9] text-white'
                  : 'bg-white dark:bg-[#201633] border border-[#DDD6FE] dark:border-[#3B2B5E] text-[#475569] dark:text-[#C4B5FD]'
              }`}
            >
              {r} km
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {CATEGORY_META.map((cat) => {
            const active = selectedCategories.includes(cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleCategory(cat.id)}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? cat.badgeClass
                    : 'bg-white/60 dark:bg-[#201633]/60 border-slate-200 dark:border-[#3B2B5E] text-slate-500 dark:text-slate-400 opacity-70'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {latitude === null || longitude === null ? (
        <div className="rounded-xl border border-dashed border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF]/60 dark:bg-[#160F24] p-5 text-sm text-[#475569] dark:text-[#C4B5FD]">
          Authorize location access in <strong>Personal Safety Mode</strong> above to search
          nearby emergency and medical facilities around your coordinates.
        </div>
      ) : (
        <>
          {data?.osmStatus === 'unavailable' && data.osmMessage && (
            <div
              role="status"
              className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200"
            >
              {data.osmMessage}
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-[#DC2626] dark:text-red-400">
              {error}
            </p>
          )}

          {loading ? (
            <div className="py-6 flex items-center gap-2 text-sm text-[#6D28D9] dark:text-[#A78BFA]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Searching nearby public safety services...</span>
            </div>
          ) : (
            <div className="space-y-3">
              {(data?.services ?? []).length === 0 ? (
                <p className="text-sm text-[#475569] dark:text-[#C4B5FD]">
                  No facilities matched within {radiusKm} km for the selected filters. Try
                  expanding the radius or enabling additional service categories.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {(data?.services ?? []).map((svc) => {
                    const meta = CATEGORY_META.find((c) => c.id === svc.category);
                    return (
                      <article
                        key={svc.id}
                        className="rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-[#F5F3FF]/60 dark:bg-[#160F24] p-4 space-y-2.5 flex flex-col justify-between"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <CategoryIcon category={svc.category} />
                              <h3 className="text-sm font-bold text-[#1E293B] dark:text-white">
                                {svc.name}
                              </h3>
                            </div>
                            {svc.distanceKm !== null && (
                              <span className="text-xs font-mono font-semibold text-[#6D28D9] dark:text-[#A78BFA] shrink-0">
                                ~{svc.distanceKm} km
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span
                              className={`inline-block rounded-md border px-2 py-0.5 font-semibold ${
                                meta?.badgeClass ?? ''
                              }`}
                            >
                              {meta?.label ?? svc.category}
                            </span>
                            <span className="text-[#64748B] dark:text-[#A78BFA]">
                              {svc.sourceAttribution}
                            </span>
                          </div>

                          <p className="text-xs text-[#475569] dark:text-[#C4B5FD] flex items-start gap-1.5">
                            <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{svc.addressLabel}</span>
                          </p>

                          {svc.availability && (
                            <p className="text-xs text-[#64748B] dark:text-[#A78BFA]">
                              Hours: {svc.availability}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {svc.phoneNumber && (
                            <a
                              href={`tel:${svc.phoneNumber.replace(/\s+/g, '')}`}
                              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-semibold"
                            >
                              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Call {svc.phoneNumber}</span>
                            </a>
                          )}

                          {svc.directionsSupported && !svc.addressConfidential && (
                            <button
                              type="button"
                              onClick={() => setPendingDirectionsService(svc)}
                              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#201633] text-xs font-semibold text-[#1E293B] dark:text-white hover:border-[#6D28D9] cursor-pointer"
                            >
                              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>External Directions</span>
                            </button>
                          )}

                          {svc.officialUrl && (
                            <a
                              href={svc.officialUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#201633] text-xs font-semibold text-[#475569] dark:text-[#C4B5FD]"
                            >
                              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Official Site</span>
                            </a>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              <div className="text-[11px] text-[#64748B] dark:text-[#A78BFA] space-y-1 pt-1">
                <p>
                  {data?.distanceNote ||
                    'Distances are straight-line estimates and not travel routing times.'}
                </p>
                <p>
                  {data?.privacyNotice ||
                    'Confidential women’s shelter street addresses are intentionally omitted from public listings.'}
                </p>
              </div>
            </div>
          )}
        </>
      )}

      {/* Privacy Disclosure before opening external directions */}
      {pendingDirectionsService && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="External Directions Privacy Notice"
          className="rounded-xl border border-[#6D28D9]/40 bg-[#F5F3FF] dark:bg-[#160F24] p-4 space-y-3"
        >
          <p className="text-sm font-bold text-[#1E293B] dark:text-white">
            Open External Route Directions to {pendingDirectionsService.name}?
          </p>
          <p className="text-xs text-[#475569] dark:text-[#C4B5FD] leading-relaxed">
            Opening OpenStreetMap directions will transmit your current origin coordinates
            and destination to an external third-party map service in a new browser tab.
            SafeStride does not send directions externally unless you confirm below.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {buildExternalDirectionsUrl(pendingDirectionsService) && (
              <a
                href={buildExternalDirectionsUrl(pendingDirectionsService)!}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setPendingDirectionsService(null)}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6D28D9] text-white text-xs font-semibold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open External Directions</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => setPendingDirectionsService(null)}
              className="min-h-[38px] px-4 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#201633] text-xs font-semibold text-[#1E293B] dark:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
