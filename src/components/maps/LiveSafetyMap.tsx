import { useEffect, useRef, useState } from 'react';
import { LocateFixed, MapPin, Minus, Plus } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import type { NearbySafetyServiceRecord } from '../../types/safestride';

export interface MapCoordinatePoint {
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  recordedAt?: string;
}

interface LiveSafetyMapProps {
  center: MapCoordinatePoint | null;
  trail?: MapCoordinatePoint[];
  services?: NearbySafetyServiceRecord[];
  heightClassName?: string;
  emptyLabel?: string;
}

const SERVICE_PIN_COLORS: Record<string, string> = {
  police: '#2563EB',
  hospital: '#DC2626',
  pharmacy: '#15803D',
  womens_support: '#6D28D9',
};

export function LiveSafetyMap({
  center,
  trail = [],
  services = [],
  heightClassName = 'h-72 sm:h-80',
  emptyLabel = 'Authorize location access to render your live position map.',
}: LiveSafetyMapProps) {
  const { resolvedTheme } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const layerGroupRef = useRef<import('leaflet').LayerGroup | null>(null);
  const tileLayerRef = useRef<import('leaflet').TileLayer | null>(null);
  const leafletRef = useRef<typeof import('leaflet') | null>(null);

  const [mapReady, setMapReady] = useState(false);
  const [tileUnavailable, setTileUnavailable] = useState(false);

  // Client-only dynamic Leaflet initialization (SSR safe for Node tests)
  useEffect(() => {
    if (typeof window === 'undefined' || !containerRef.current || mapRef.current) {
      return;
    }

    let cancelled = false;
    let resizeObserver: ResizeObserver | undefined;

    void import('leaflet').then((leafletModule) => {
      if (cancelled || !containerRef.current || mapRef.current) return;

      const L = leafletModule.default ?? leafletModule;
      leafletRef.current = L;

      const initialLat = center?.latitude ?? 52.52;
      const initialLng = center?.longitude ?? 13.405;

      const map = L.map(containerRef.current, {
        center: [initialLat, initialLng],
        zoom: center ? 15 : 13,
        zoomControl: false,
        attributionControl: true,
      });

      const tileLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
        referrerPolicy: 'strict-origin-when-cross-origin',
      });

      tileLayer.on('tileerror', () => {
        setTileUnavailable(true);
      });
      tileLayer.on('tileload', () => {
        setTileUnavailable(false);
      });

      tileLayer.addTo(map);
      const group = L.layerGroup().addTo(map);

      mapRef.current = map;
      tileLayerRef.current = tileLayer;
      layerGroupRef.current = group;
      setMapReady(true);
      resizeObserver = new ResizeObserver(() => map.invalidateSize({ pan: false }));
      resizeObserver.observe(containerRef.current);
      map.invalidateSize({ pan: false });
    });

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      layerGroupRef.current = null;
      tileLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-render current fix marker, accuracy circle, breadcrumb trail, and nearby service pins
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!mapReady || !L || !map || !group) return;

    group.clearLayers();

    if (center) {
      if (typeof center.accuracyMeters === 'number' && center.accuracyMeters > 0) {
        L.circle([center.latitude, center.longitude], {
          radius: center.accuracyMeters,
          color: '#6D28D9',
          fillColor: '#A78BFA',
          fillOpacity: 0.18,
          weight: 1.5,
        }).addTo(group);
      }

      const userIcon = L.divIcon({
        className: 'safestride-user-pin',
        html: '<div style="width:18px;height:18px;border-radius:9999px;background:#DC2626;border:3px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>',
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });

      const userPopup = document.createElement('div');
      const userTitle = document.createElement('strong');
      userTitle.textContent = 'Current Position';
      userPopup.appendChild(userTitle);
      userPopup.appendChild(document.createElement('br'));
      userPopup.appendChild(
        document.createTextNode(`Accuracy: ~${Math.round(center.accuracyMeters ?? 0)} m`)
      );

      L.marker([center.latitude, center.longitude], { icon: userIcon })
        .bindPopup(userPopup)
        .addTo(group);

      map.setView([center.latitude, center.longitude], Math.max(map.getZoom(), 14), {
        animate: true,
      });
    }

    if (trail.length > 1) {
      const latLngs = trail.map((pt) => [pt.latitude, pt.longitude] as [number, number]);
      L.polyline(latLngs, {
        color: '#E84C88',
        weight: 3,
        opacity: 0.85,
        dashArray: '6 4',
      }).addTo(group);
    }

    for (const svc of services) {
      if (
        svc.addressConfidential ||
        svc.latitude === null ||
        svc.longitude === null
      ) {
        continue;
      }

      const pinColor = SERVICE_PIN_COLORS[svc.category] ?? '#6D28D9';
      const svcIcon = L.divIcon({
        className: 'safestride-service-pin',
        html: `<div style="width:14px;height:14px;border-radius:9999px;background:${pinColor};border:2px solid #FFFFFF;box-shadow:0 1px 4px rgba(0,0,0,0.35);"></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      });

      const svcPopup = document.createElement('div');
      const svcTitle = document.createElement('strong');
      svcTitle.textContent = svc.name;
      svcPopup.appendChild(svcTitle);
      if (svc.distanceKm !== null) {
        svcPopup.appendChild(document.createElement('br'));
        svcPopup.appendChild(
          document.createTextNode(`Approx. ${svc.distanceKm} km straight-line`)
        );
      }
      svcPopup.appendChild(document.createElement('br'));
      svcPopup.appendChild(document.createTextNode(svc.addressLabel));

      L.marker([svc.latitude, svc.longitude], { icon: svcIcon })
        .bindPopup(svcPopup)
        .addTo(group);
    }
  }, [center, mapReady, services, trail]);

  const handleRecenter = () => {
    if (mapRef.current && center) {
      mapRef.current.setView([center.latitude, center.longitude], 15, { animate: true });
    }
  };

  const handleZoom = (delta: number) => {
    if (mapRef.current) {
      mapRef.current.setZoom(mapRef.current.getZoom() + delta);
    }
  };

  return (
    <div className="space-y-2">
      <div
        className={`relative w-full ${heightClassName} rounded-2xl overflow-hidden border border-[#C4B5FD] dark:border-[#4C3A75] bg-[#EDE9FE] dark:bg-[#160F24] shadow-xs`}
      >
        <div
          ref={containerRef}
          className="w-full h-full"
          data-map-theme={resolvedTheme}
          aria-label="Interactive SafeStride location map"
        />

        {!center && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 bg-[#160F24]/55 backdrop-blur-[1px]">
            <div className="rounded-xl bg-white/95 dark:bg-[#23183A]/95 border border-[#C4B5FD] dark:border-[#4C3A75] px-4 py-3 text-center max-w-sm shadow-sm">
              <MapPin className="w-5 h-5 mx-auto mb-1 text-[#6D28D9] dark:text-[#C4B5FD]" />
              <p className="text-xs font-medium text-[#1E293B] dark:text-[#F5F3FF]">
                {emptyLabel}
              </p>
            </div>
          </div>
        )}

        {/* Map Controls Overlay */}
        <div className="absolute top-3 right-3 z-[400] flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => handleZoom(1)}
            aria-label="Zoom in map"
            className="w-9 h-9 rounded-lg bg-white/95 dark:bg-[#23183A]/95 border border-[#C4B5FD] dark:border-[#5B4689] text-[#1E293B] dark:text-white flex items-center justify-center shadow-sm hover:border-[#6D28D9] dark:hover:border-[#A78BFA] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleZoom(-1)}
            aria-label="Zoom out map"
            className="w-9 h-9 rounded-lg bg-white/95 dark:bg-[#23183A]/95 border border-[#C4B5FD] dark:border-[#5B4689] text-[#1E293B] dark:text-white flex items-center justify-center shadow-sm hover:border-[#6D28D9] dark:hover:border-[#A78BFA] cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
          {center && (
            <button
              type="button"
              onClick={handleRecenter}
              aria-label="Re-center map on current location"
              className="w-9 h-9 rounded-lg bg-white/95 dark:bg-[#23183A]/95 border border-[#C4B5FD] dark:border-[#5B4689] text-[#6D28D9] dark:text-[#C4B5FD] flex items-center justify-center shadow-sm hover:border-[#6D28D9] dark:hover:border-[#A78BFA] cursor-pointer"
            >
              <LocateFixed className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {tileUnavailable && (
        <p className="text-xs text-amber-800 dark:text-amber-300">
          Map tile imagery could not be loaded right now; coordinates and nearby service
          distances remain available below.
        </p>
      )}
    </div>
  );
}
