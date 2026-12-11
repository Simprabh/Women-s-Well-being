import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  buildNearbyQueryKey,
  haversineMeters,
  nearbyQuerySignature,
  shouldAutoFetchNearby,
} from '../src/features/sos/NearbyServicesPanel.js';
import {
  appendUniqueTrailPoint,
  canCommitLocationPollResult,
  classifyRecipientLocationHttpError,
} from '../src/features/sos/RecipientSharePage.js';
import type { SafetyServiceCategory } from '../src/types/safestride.js';

const DEFAULT_CATEGORIES: SafetyServiceCategory[] = [
  'police',
  'hospital',
  'pharmacy',
  'womens_support',
];

test('NearbyServicesPanel triggers on first valid location and respects 250m threshold', () => {
  // Berlin center reference coordinates
  const lat0 = 52.52;
  const lng0 = 13.405;

  // Null coordinates never trigger
  assert.equal(
    shouldAutoFetchNearby({
      latitude: null,
      longitude: null,
      radiusKm: 3,
      selectedCategories: DEFAULT_CATEGORIES,
      lastSuccessKey: null,
      lastFailedSignature: null,
      inFlightSignature: null,
    }),
    false
  );

  // First valid fix triggers
  assert.equal(
    shouldAutoFetchNearby({
      latitude: lat0,
      longitude: lng0,
      radiusKm: 3,
      selectedCategories: DEFAULT_CATEGORIES,
      lastSuccessKey: null,
      lastFailedSignature: null,
      inFlightSignature: null,
    }),
    true
  );

  const lastSuccessKey = buildNearbyQueryKey(lat0, lng0, 3, DEFAULT_CATEGORIES);

  // Small drift (~111m north) stays below 250m and does NOT refetch
  const latSmallDrift = lat0 + 0.001;
  assert.ok(haversineMeters(lat0, lng0, latSmallDrift, lng0) < 250);
  assert.equal(
    shouldAutoFetchNearby({
      latitude: latSmallDrift,
      longitude: lng0,
      radiusKm: 3,
      selectedCategories: DEFAULT_CATEGORIES,
      lastSuccessKey,
      lastFailedSignature: null,
      inFlightSignature: null,
    }),
    false
  );

  // Movement >= 250m (~333m north) triggers a new fetch
  const latLargeMove = lat0 + 0.003;
  assert.ok(haversineMeters(lat0, lng0, latLargeMove, lng0) >= 250);
  assert.equal(
    shouldAutoFetchNearby({
      latitude: latLargeMove,
      longitude: lng0,
      radiusKm: 3,
      selectedCategories: DEFAULT_CATEGORIES,
      lastSuccessKey,
      lastFailedSignature: null,
      inFlightSignature: null,
    }),
    true
  );

  // Radius or category changes trigger immediately even with 0m movement
  assert.equal(
    shouldAutoFetchNearby({
      latitude: lat0,
      longitude: lng0,
      radiusKm: 5,
      selectedCategories: DEFAULT_CATEGORIES,
      lastSuccessKey,
      lastFailedSignature: null,
      inFlightSignature: null,
    }),
    true
  );

  assert.equal(
    shouldAutoFetchNearby({
      latitude: lat0,
      longitude: lng0,
      radiusKm: 3,
      selectedCategories: ['police', 'hospital'],
      lastSuccessKey,
      lastFailedSignature: null,
      inFlightSignature: null,
    }),
    true
  );
});

test('NearbyServicesPanel separates lastSuccessKey from failed/aborted/in-flight attempts', () => {
  const lat0 = 52.52;
  const lng0 = 13.405;
  const firstKey = buildNearbyQueryKey(lat0, lng0, 3, DEFAULT_CATEGORIES);
  const firstSig = nearbyQuerySignature(firstKey);

  // Identical in-flight request is skipped cleanly
  assert.equal(
    shouldAutoFetchNearby({
      latitude: lat0,
      longitude: lng0,
      radiusKm: 3,
      selectedCategories: DEFAULT_CATEGORIES,
      lastSuccessKey: null,
      lastFailedSignature: null,
      inFlightSignature: firstSig,
    }),
    false
  );

  // Failed identical signature prevents an uncontrolled infinite retry loop
  assert.equal(
    shouldAutoFetchNearby({
      latitude: lat0,
      longitude: lng0,
      radiusKm: 3,
      selectedCategories: DEFAULT_CATEGORIES,
      lastSuccessKey: null,
      lastFailedSignature: firstSig,
      inFlightSignature: null,
    }),
    false
  );

  // Changing radius or receiving a fresh coordinate fix after failure recovers automatically
  assert.equal(
    shouldAutoFetchNearby({
      latitude: lat0,
      longitude: lng0,
      radiusKm: 5,
      selectedCategories: DEFAULT_CATEGORIES,
      lastSuccessKey: null,
      lastFailedSignature: firstSig,
      inFlightSignature: null,
    }),
    true
  );

  // Aborted initial attempt leaves both lastSuccessKey and lastFailedSignature null, allowing retry
  assert.equal(
    shouldAutoFetchNearby({
      latitude: lat0,
      longitude: lng0,
      radiusKm: 3,
      selectedCategories: DEFAULT_CATEGORIES,
      lastSuccessKey: null,
      lastFailedSignature: null,
      inFlightSignature: null,
    }),
    true
  );

  // Source structural safeguards: lastSuccessKeyRef only updated after response check, manual refresh supported
  const source = fs.readFileSync(
    path.resolve(process.cwd(), 'src/features/sos/NearbyServicesPanel.tsx'),
    'utf8'
  );
  assert.ok(!source.includes('lastFetchKeyRef'));
  assert.match(source, /lastSuccessKeyRef\.current = queryKey;/);
  assert.match(source, /if \(seq !== fetchSeqRef\.current \|\| controller\.signal\.aborted\) return;/);
  assert.match(source, /fetchNearby\(\{\s*manual:\s*true\s*\}\)/);
});

test('RecipientSharePage polling stops on terminal statuses, rejects stale epochs, and avoids slow-request aborts', () => {
  // Terminal statuses stop polling and map cleanly
  assert.deepEqual(classifyRecipientLocationHttpError(503, 'REAL_SHARING_DISABLED'), {
    terminal: true,
    nextPhase: 'disabled',
  });
  for (const status of [401, 403, 404, 410, 423]) {
    assert.deepEqual(classifyRecipientLocationHttpError(status), {
      terminal: true,
      nextPhase: 'unavailable',
    });
  }

  // Transient statuses keep polling active for recovery
  for (const status of [429, 500, 502, 503, 504]) {
    assert.deepEqual(classifyRecipientLocationHttpError(status), {
      terminal: false,
    });
  }

  // Stale epoch, inactive polling, aborted signal, or non-verified status never commits
  assert.equal(
    canCommitLocationPollResult({
      aborted: false,
      pollingActive: true,
      requestEpoch: 2,
      currentEpoch: 2,
      statusPhase: 'verified',
    }),
    true
  );
  assert.equal(
    canCommitLocationPollResult({
      aborted: false,
      pollingActive: false,
      requestEpoch: 2,
      currentEpoch: 3,
      statusPhase: 'unavailable',
    }),
    false
  );
  assert.equal(
    canCommitLocationPollResult({
      aborted: true,
      pollingActive: true,
      requestEpoch: 2,
      currentEpoch: 2,
      statusPhase: 'verified',
    }),
    false
  );

  // Trail deduplication and cap at 25 points
  let trail: Array<{ latitude: number; longitude: number; recordedAt?: string }> = [];
  for (let i = 0; i < 30; i += 1) {
    trail = appendUniqueTrailPoint(trail, {
      latitude: 52.52 + i * 0.0001,
      longitude: 13.405,
      recordedAt: `2026-12-11T00:00:${String(i).padStart(2, '0')}Z`,
    });
  }
  assert.equal(trail.length, 25);
  const unchanged = appendUniqueTrailPoint(trail, trail[trail.length - 1]);
  assert.equal(unchanged.length, 25);

  // Structural safeguards in RecipientSharePage.tsx: overlap guard and stopPolling on cleanup
  const shareSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/features/sos/RecipientSharePage.tsx'),
    'utf8'
  );
  assert.match(shareSource, /if\s*\(\s*inFlightRef\.current\s*\|\|\s*!isPollingActiveRef\.current/);
  assert.doesNotMatch(
    shareSource,
    /const fetchAuthorizedLocation = useCallback\(async \(\) => \{\s*locationAbortRef\.current\?\.abort\(\)/
  );
  assert.match(shareSource, /stopPolling\(\);/);
});
