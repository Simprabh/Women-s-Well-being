import { useCallback, useEffect, useRef, useState } from 'react';

export interface GeoFix {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  recordedAt: string;
}

export type GeolocationPermissionState =
  | 'idle'
  | 'requesting'
  | 'granted'
  | 'denied'
  | 'unavailable'
  | 'timeout'
  | 'error';

interface UseLiveLocationTrackingOptions {
  enabled: boolean;
  onFixAccepted?: (fix: GeoFix, clientEventId: string) => void | Promise<void>;
  minIntervalMs?: number;
  minMovementMeters?: number;
}

function haversineMeters(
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

function createClientEventId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `loc_${crypto.randomUUID()}`;
  }
  return `loc_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function useLiveLocationTracking({
  enabled,
  onFixAccepted,
  minIntervalMs = 10_000,
  minMovementMeters = 15,
}: UseLiveLocationTrackingOptions) {
  const [permissionState, setPermissionState] = useState<GeolocationPermissionState>('idle');
  const [currentFix, setCurrentFix] = useState<GeoFix | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [lowAccuracyWarning, setLowAccuracyWarning] = useState<string | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const lastAcceptedFixRef = useRef<{ fix: GeoFix; sentAtMs: number } | null>(null);
  const onFixAcceptedRef = useRef(onFixAccepted);
  onFixAcceptedRef.current = onFixAccepted;

  const stopWatching = useCallback(() => {
    if (
      watchIdRef.current !== null &&
      typeof navigator !== 'undefined' &&
      'geolocation' in navigator
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const handlePosition = useCallback(
    (pos: GeolocationPosition, forceEmit = false) => {
      const { latitude, longitude, accuracy } = pos.coords;
      if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180
      ) {
        setGeoError('Device returned invalid coordinates.');
        return;
      }

      const safeAccuracy = Number.isFinite(accuracy)
        ? Math.min(10000, Math.max(0, Number(accuracy.toFixed(1))))
        : 100;

      const fix: GeoFix = {
        latitude: Number(latitude.toFixed(6)),
        longitude: Number(longitude.toFixed(6)),
        accuracyMeters: safeAccuracy,
        recordedAt: new Date(pos.timestamp || Date.now()).toISOString(),
      };

      setPermissionState('granted');
      setGeoError(null);
      setCurrentFix(fix);

      if (safeAccuracy > 150) {
        setLowAccuracyWarning(
          `Low GPS accuracy (~${Math.round(safeAccuracy)} m). Signals indoors may be approximate.`
        );
      } else {
        setLowAccuracyWarning(null);
      }

      const nowMs = Date.now();
      const prev = lastAcceptedFixRef.current;
      const elapsedOk = !prev || nowMs - prev.sentAtMs >= minIntervalMs;
      const movedMeters = prev
        ? haversineMeters(
            prev.fix.latitude,
            prev.fix.longitude,
            fix.latitude,
            fix.longitude
          )
        : Infinity;

      if (forceEmit || elapsedOk || movedMeters >= minMovementMeters) {
        lastAcceptedFixRef.current = { fix, sentAtMs: nowMs };
        if (onFixAcceptedRef.current) {
          void onFixAcceptedRef.current(fix, createClientEventId());
        }
      }
    },
    [minIntervalMs, minMovementMeters]
  );

  const handleGeoError = useCallback((err: GeolocationPositionError) => {
    if (err.code === err.PERMISSION_DENIED) {
      setPermissionState('denied');
      setGeoError(
        'Location permission was denied. Enable browser location access or use emergency call links directly.'
      );
      stopWatching();
    } else if (err.code === err.POSITION_UNAVAILABLE) {
      setPermissionState('unavailable');
      setGeoError('Device location could not be determined right now.');
    } else if (err.code === err.TIMEOUT) {
      setPermissionState('timeout');
      setGeoError('Location lookup timed out. Check device GPS or network connectivity.');
    } else {
      setPermissionState('error');
      setGeoError('Unable to read device location.');
    }
  }, [stopWatching]);

  const requestSinglePosition = useCallback(async (): Promise<GeoFix | null> => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setPermissionState('unavailable');
      setGeoError('Browser geolocation is not supported on this device.');
      return null;
    }

    setPermissionState('requesting');
    setGeoError(null);

    return new Promise<GeoFix | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          handlePosition(pos, true);
          resolve({
            latitude: Number(pos.coords.latitude.toFixed(6)),
            longitude: Number(pos.coords.longitude.toFixed(6)),
            accuracyMeters: Number.isFinite(pos.coords.accuracy)
              ? Math.min(10000, Math.max(0, Number(pos.coords.accuracy.toFixed(1))))
              : 100,
            recordedAt: new Date(pos.timestamp || Date.now()).toISOString(),
          });
        },
        (err) => {
          handleGeoError(err);
          resolve(null);
        },
        {
          enableHighAccuracy: true,
          timeout: 10_000,
          maximumAge: 5_000,
        }
      );
    });
  }, [handleGeoError, handlePosition]);

  useEffect(() => {
    if (!enabled) {
      stopWatching();
      return;
    }

    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setPermissionState('unavailable');
      setGeoError('Browser geolocation is not supported on this device.');
      return;
    }

    setPermissionState('requesting');
    const watchId = navigator.geolocation.watchPosition(
      (pos) => handlePosition(pos, false),
      handleGeoError,
      {
        enableHighAccuracy: true,
        timeout: 15_000,
        maximumAge: 5_000,
      }
    );
    watchIdRef.current = watchId;

    return () => {
      navigator.geolocation.clearWatch(watchId);
      if (watchIdRef.current === watchId) {
        watchIdRef.current = null;
      }
    };
  }, [enabled, handleGeoError, handlePosition, stopWatching]);

  const resetTrackingFix = useCallback(() => {
    stopWatching();
    lastAcceptedFixRef.current = null;
    setCurrentFix(null);
    setGeoError(null);
    setLowAccuracyWarning(null);
    setPermissionState('idle');
  }, [stopWatching]);

  return {
    permissionState,
    currentFix,
    geoError,
    lowAccuracyWarning,
    requestSinglePosition,
    stopWatching,
    resetTrackingFix,
  };
}
