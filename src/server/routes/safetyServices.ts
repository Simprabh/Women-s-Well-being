import { Router, type RequestHandler } from 'express';
import { requireSupabaseAuth } from '../middleware/requireAuth.js';
import {
  isValidWgs84Coordinate,
  lookupNearbySafetyServices,
  type FetchLike,
  type SafetyServiceCategory,
} from '../lib/nearbySafetyServices.js';

export interface SafetyServicesRouterOptions {
  authMiddleware?: RequestHandler;
  fetchImpl?: FetchLike;
}

const ALLOWED_RADII = new Set([1, 3, 5, 10]);
const ALLOWED_CATEGORIES = new Set<SafetyServiceCategory>([
  'police',
  'hospital',
  'pharmacy',
  'womens_support',
]);

export function createSafetyServicesRouter(
  options: SafetyServicesRouterOptions = {}
): Router {
  const router = Router();
  const authMiddleware = options.authMiddleware ?? requireSupabaseAuth;

  router.use(authMiddleware);

  /**
   * GET /api/safety-services/nearby
   * Queries nearby police, hospitals, pharmacies (OSM Overpass) and verified
   * SafeStride women's support centres with Haversine straight-line distances.
   */
  router.get('/nearby', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const radiusRaw = req.query.radiusKm === undefined ? 3 : Number(req.query.radiusKm);

    if (!isValidWgs84Coordinate(lat, lng)) {
      res.status(400).json({
        error: 'Valid finite WGS84 coordinates (lat, lng) are required.',
      });
      return;
    }

    if (!ALLOWED_RADII.has(radiusRaw)) {
      res.status(400).json({
        error: 'Radius must be one of 1, 3, 5, or 10 km.',
      });
      return;
    }

    const rawCategories =
      typeof req.query.categories === 'string' && req.query.categories.trim()
        ? req.query.categories
            .split(',')
            .map((c) => c.trim())
            .filter((c): c is SafetyServiceCategory =>
              ALLOWED_CATEGORIES.has(c as SafetyServiceCategory)
            )
        : (['police', 'hospital', 'pharmacy', 'womens_support'] as SafetyServiceCategory[]);

    if (rawCategories.length === 0) {
      res.status(400).json({
        error: 'Select at least one valid safety service category.',
      });
      return;
    }

    const result = await lookupNearbySafetyServices({
      latitude: lat,
      longitude: lng,
      radiusKm: radiusRaw as 1 | 3 | 5 | 10,
      categories: rawCategories,
      fetchImpl: options.fetchImpl,
    });

    res.json(result);
  });

  return router;
}

export default createSafetyServicesRouter();
