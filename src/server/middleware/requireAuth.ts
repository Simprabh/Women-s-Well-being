import type { NextFunction, Request, Response } from 'express';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import {
  createUserScopedSupabaseClient,
  getSupabasePublicConfig,
} from '../lib/supabaseServer.js';

export interface AuthenticatedRequest extends Request {
  auth?: {
    user: User;
    accessToken: string;
    supabase: SupabaseClient;
  };
}

export async function requireSupabaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Authentication required. Please sign in to continue.',
      code: 'MISSING_BEARER_TOKEN',
    });
    return;
  }

  const accessToken = authHeader.slice('Bearer '.length).trim();
  if (!accessToken || accessToken.length > 8192) {
    res.status(401).json({
      error: 'Invalid authentication token.',
      code: 'INVALID_BEARER_TOKEN',
    });
    return;
  }

  if (!getSupabasePublicConfig()) {
    res.status(503).json({
      error: 'Supabase authentication is not configured on the server.',
      code: 'SUPABASE_NOT_CONFIGURED',
    });
    return;
  }

  const userClient = createUserScopedSupabaseClient(accessToken);
  if (!userClient) {
    res.status(503).json({
      error: 'Supabase authentication is not configured on the server.',
      code: 'SUPABASE_NOT_CONFIGURED',
    });
    return;
  }

  try {
    const { data, error } = await userClient.auth.getUser(accessToken);
    if (error || !data.user) {
      res.status(401).json({
        error: 'Session is invalid or has expired. Please sign in again.',
        code: 'INVALID_OR_EXPIRED_SESSION',
      });
      return;
    }

    req.auth = {
      user: data.user,
      accessToken,
      supabase: userClient,
    };
    next();
  } catch {
    res.status(500).json({
      error: 'Unable to verify authentication session.',
      code: 'AUTH_VERIFICATION_FAILED',
    });
  }
}
