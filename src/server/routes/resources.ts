import { Router, type NextFunction, type Request, type Response } from 'express';
import type { FirestoreResourceCollection } from '../../types/safestride.js';
import {
  getFirestoreInstance,
  markFirestoreConnectivityUnavailable,
  markFirestoreConnectivityVerified,
} from '../lib/firebaseAdmin.js';
import {
  parseResourceListQuery,
  queryVerifiedFirestoreResources,
  type FirestoreDatabaseLike,
} from '../lib/firestoreValidation.js';
import { requireSupabaseAuth } from '../middleware/requireAuth.js';

export interface ResourcesRouterDependencies {
  authMiddleware?: (req: Request, res: Response, next: NextFunction) => void | Promise<void>;
  getDb?: () => FirestoreDatabaseLike | null;
  onFirestoreSuccess?: () => void;
  onFirestoreFailure?: () => void;
}

const ROUTE_TO_COLLECTION: ReadonlyArray<{
  path: string;
  collection: FirestoreResourceCollection;
}> = [
  { path: '/awareness', collection: 'awareness_articles' },
  { path: '/self-defence', collection: 'self_defence_resources' },
  { path: '/pcos', collection: 'pcos_resources' },
  { path: '/gbv-support', collection: 'gbv_support_resources' },
  { path: '/helplines', collection: 'helplines' },
];

export function createResourcesRouter(deps: ResourcesRouterDependencies = {}): Router {
  const router = Router();
  const authMiddleware = deps.authMiddleware ?? requireSupabaseAuth;
  const getDb =
    deps.getDb ??
    (() => getFirestoreInstance() as unknown as FirestoreDatabaseLike | null);
  const onFirestoreSuccess =
    deps.onFirestoreSuccess ?? markFirestoreConnectivityVerified;
  const onFirestoreFailure =
    deps.onFirestoreFailure ?? markFirestoreConnectivityUnavailable;

  router.use(authMiddleware);

  for (const routeDef of ROUTE_TO_COLLECTION) {
    router.get(routeDef.path, async (req: Request, res: Response) => {
      const parsedQuery = parseResourceListQuery(
        req.query as Record<string, unknown>,
        routeDef.collection
      );
      if (!parsedQuery.ok) {
        res.status(400).json({
          error: parsedQuery.error,
          code: 'INVALID_QUERY_PARAMETERS',
        });
        return;
      }

      const db = getDb();
      if (!db) {
        res.status(503).json({
          error:
            'Verified educational resources are temporarily unavailable because server-side Firestore credentials are not configured.',
          code: 'FIRESTORE_NOT_CONFIGURED',
          collection: routeDef.collection,
        });
        return;
      }

      try {
        const result = await queryVerifiedFirestoreResources(
          db,
          routeDef.collection,
          parsedQuery.value
        );

        if (!result.ok) {
          res.status(result.status).json({
            error: result.error,
            code: result.code,
            collection: routeDef.collection,
          });
          return;
        }

        onFirestoreSuccess();
        res.json(result.data);
      } catch {
        onFirestoreFailure();
        res.status(503).json({
          error:
            'Verified educational resources could not be retrieved from Firestore right now. Please try again later.',
          code: 'FIRESTORE_UNAVAILABLE',
          collection: routeDef.collection,
        });
      }
    });
  }

  return router;
}

export default createResourcesRouter();
