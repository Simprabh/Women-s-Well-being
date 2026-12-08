import { X509Certificate } from 'node:crypto';
import { Pool, type PoolConfig, type QueryResult } from 'pg';
import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  AiDetectedDomain,
  AiEvaluationCheckMethod,
  AiEvaluationDimensionId,
  AiEvaluationDimensionResult,
  AiEvaluationDimensionStatus,
  AiEvaluationResult,
  AiMonitoringEventRecord,
  AiPricingStatus,
  AiRequestOutcome,
  AiResponseMechanism,
  AiUsageDbStatus,
  AiUsageTopicCategory,
  AssistantFallbackReason,
  AssistantTopic,
  TokenReconciliationStatus,
} from '../../types/safestride.js';
import {
  AI_EVALUATION_SCHEMA_LIMITATIONS_NOTE,
  CLINICAL_EVALUATION_DISCLAIMER,
} from './aiEvaluation.js';

const FORBIDDEN_DB_ROLES = new Set([
  'postgres',
  'supabase_admin',
  'supabase_auth_admin',
  'supabase_storage_admin',
  'supabase_read_only_user',
  'supabase_replication_admin',
  'dashboard_user',
  'authenticator',
  'service_role',
  'anon',
  'authenticated',
  'rdsadmin',
  'cloudsqladmin',
  'azure_pg_admin',
  'pg_read_all_data',
  'pg_write_all_data',
  'pg_execute_server_program',
  'pg_read_server_files',
  'pg_write_server_files',
]);

const INSECURE_SSL_MODES = new Set(['disable', 'allow', 'prefer', 'no-verify']);
const REQUIRED_WRITER_ROLE = 'safestride_ai_monitor_writer';
const MAX_IN_PROCESS_REQUEST_IDS = 2000;

export interface MonitoringDbConfig {
  configured: boolean;
  sanitizedHost: string | null;
  port: number | null;
  database: string | null;
  poolerUsernameDetected: boolean;
  caConfigured: boolean;
  tlsStrict: boolean;
  rejectedReason?: string;
}

interface InternalResolvedPoolParams {
  ok: true;
  poolConfig: PoolConfig;
  status: MonitoringDbConfig;
}

interface InternalUnconfiguredOrRejected {
  ok: false;
  status: MonitoringDbConfig;
}

function extractBasePostgresRole(username: string): string {
  const normalized = username.trim().toLowerCase();
  const dotIdx = normalized.indexOf('.');
  return dotIdx > 0 ? normalized.slice(0, dotIdx) : normalized;
}

function hasForbiddenSslOverride(parsed: URL): boolean {
  for (const [rawKey, rawVal] of parsed.searchParams.entries()) {
    const key = rawKey.trim().toLowerCase();
    const val = rawVal.trim().toLowerCase();

    if (key === 'sslmode' && INSECURE_SSL_MODES.has(val)) {
      return true;
    }
    if (key === 'ssl' && (val === 'false' || val === '0' || val === 'no' || val === 'off')) {
      return true;
    }
    if (
      (key === 'sslrejectunauthorized' || key === 'rejectunauthorized') &&
      (val === 'false' || val === '0' || val === 'no')
    ) {
      return true;
    }
  }
  return false;
}

const TLS_ERROR_CODES = new Set([
  'SELF_SIGNED_CERT_IN_CHAIN',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'UNABLE_TO_GET_ISSUER_CERT',
  'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'CERT_HAS_EXPIRED',
  'CERT_NOT_YET_VALID',
  'ERR_TLS_CERT_ALTNAME_INVALID',
  'UNABLE_TO_GET_CRL',
  'CERT_REVOKED',
  'CERT_UNTRUSTED',
  'CERT_REJECTED',
]);

export type CaPemValidationResult =
  | { ok: true; caPem: string | null; certCount: number }
  | { ok: false; reason: 'INVALID_CA_CERTIFICATE_PEM' };

/**
 * Normalizes multiline, escaped-newline (`\\n`), and single-line space-flattened PEM
 * certificate bundles and validates every certificate block via crypto.X509Certificate.
 */
export function normalizeAndValidateCaPem(rawCa: string): CaPemValidationResult {
  let trimmed = rawCa.trim();
  if (!trimmed) {
    return { ok: true, caPem: null, certCount: 0 };
  }

  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }

  const withNewlines = trimmed
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\n')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  const certRegex = /-----BEGIN CERTIFICATE-----([\s\S]*?)-----END CERTIFICATE-----/g;
  const normalizedBlocks: string[] = [];
  let remainder = withNewlines;
  let match: RegExpExecArray | null;

  while ((match = certRegex.exec(withNewlines)) !== null) {
    const bodyBase64 = match[1].replace(/\s+/g, '');
    if (
      bodyBase64.length < 32 ||
      bodyBase64.length % 4 !== 0 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(bodyBase64)
    ) {
      return { ok: false, reason: 'INVALID_CA_CERTIFICATE_PEM' };
    }

    const wrapped = bodyBase64.match(/.{1,64}/g)?.join('\n') ?? bodyBase64;
    const canonicalPem = `-----BEGIN CERTIFICATE-----\n${wrapped}\n-----END CERTIFICATE-----`;

    try {
      new X509Certificate(canonicalPem);
    } catch {
      return { ok: false, reason: 'INVALID_CA_CERTIFICATE_PEM' };
    }

    normalizedBlocks.push(canonicalPem);
    remainder = remainder.replace(match[0], '');
  }

  if (normalizedBlocks.length === 0 || remainder.trim().length > 0) {
    return { ok: false, reason: 'INVALID_CA_CERTIFICATE_PEM' };
  }

  return {
    ok: true,
    caPem: normalizedBlocks.join('\n'),
    certCount: normalizedBlocks.length,
  };
}

export type SanitizedMonitoringDbErrorReason =
  | 'TLS_CERTIFICATE_VERIFICATION_FAILED'
  | 'DB_AUTHENTICATION_FAILED'
  | 'IDENTITY_VERIFICATION_FAILED'
  | 'PERSISTENCE_RPC_FAILED';

export function classifyPostgresErrorReason(
  err: unknown,
  phase: 'identity' | 'rpc'
): SanitizedMonitoringDbErrorReason {
  const errObj = err as { code?: unknown; message?: unknown } | null | undefined;
  const code = typeof errObj?.code === 'string' ? errObj.code.trim().toUpperCase() : '';
  const msg = typeof errObj?.message === 'string' ? errObj.message : '';

  if (
    TLS_ERROR_CODES.has(code) ||
    code.startsWith('ERR_TLS_') ||
    code.startsWith('ERR_SSL_') ||
    /self-signed certificate|unable to verify|certificate has expired|not yet valid|hostname\/ip does not match|altnames|pem routines/i.test(
      msg
    )
  ) {
    return 'TLS_CERTIFICATE_VERIFICATION_FAILED';
  }

  if (
    code === '28P01' ||
    code === '28000' ||
    /password authentication failed|authentication failed|no pg_hba\.conf entry/i.test(msg)
  ) {
    return 'DB_AUTHENTICATION_FAILED';
  }

  return phase === 'identity' ? 'IDENTITY_VERIFICATION_FAILED' : 'PERSISTENCE_RPC_FAILED';
}

function resolveInternalPoolConfig(
  env: NodeJS.ProcessEnv = process.env
): InternalResolvedPoolParams | InternalUnconfiguredOrRejected {
  const rawUrl = env.AI_MONITORING_DATABASE_URL?.trim() ?? '';
  const caValidation = normalizeAndValidateCaPem(env.AI_MONITORING_DB_SSL_CA_PEM ?? '');
  const caPem = caValidation.ok ? caValidation.caPem : null;
  const caConfigured = Boolean(caPem);

  if (!rawUrl || rawUrl.includes('YOUR_') || rawUrl.includes('REPLACE_WITH_')) {
    return {
      ok: false,
      status: {
        configured: false,
        sanitizedHost: null,
        port: null,
        database: null,
        poolerUsernameDetected: false,
        caConfigured,
        tlsStrict: true,
        ...(caValidation.ok ? {} : { rejectedReason: caValidation.reason }),
      },
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return {
      ok: false,
      status: {
        configured: false,
        sanitizedHost: null,
        port: null,
        database: null,
        poolerUsernameDetected: false,
        caConfigured: Boolean(caPem),
        tlsStrict: true,
        rejectedReason: 'INVALID_DATABASE_URL',
      },
    };
  }

  if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') {
    return {
      ok: false,
      status: {
        configured: false,
        sanitizedHost: null,
        port: null,
        database: null,
        poolerUsernameDetected: false,
        caConfigured: Boolean(caPem),
        tlsStrict: true,
        rejectedReason: 'UNSUPPORTED_DATABASE_PROTOCOL',
      },
    };
  }

  if (!parsed.hostname) {
    return {
      ok: false,
      status: {
        configured: false,
        sanitizedHost: null,
        port: null,
        database: null,
        poolerUsernameDetected: false,
        caConfigured: Boolean(caPem),
        tlsStrict: true,
        rejectedReason: 'INVALID_DATABASE_HOST',
      },
    };
  }

  if (hasForbiddenSslOverride(parsed)) {
    return {
      ok: false,
      status: {
        configured: false,
        sanitizedHost: parsed.hostname,
        port: parsed.port ? Number(parsed.port) : 5432,
        database: decodeURIComponent(parsed.pathname.replace(/^\//, '')) || 'postgres',
        poolerUsernameDetected: parsed.username.includes('.'),
        caConfigured: Boolean(caPem),
        tlsStrict: true,
        rejectedReason: 'INSECURE_SSL_MODE_REJECTED',
      },
    };
  }

  const decodedUsername = decodeURIComponent(parsed.username || '').trim();
  const normalizedUsername = decodedUsername.toLowerCase();
  const baseRole = extractBasePostgresRole(decodedUsername);

  if (
    !normalizedUsername ||
    !baseRole ||
    FORBIDDEN_DB_ROLES.has(normalizedUsername) ||
    FORBIDDEN_DB_ROLES.has(baseRole)
  ) {
    return {
      ok: false,
      status: {
        configured: false,
        sanitizedHost: parsed.hostname,
        port: parsed.port ? Number(parsed.port) : 5432,
        database: decodeURIComponent(parsed.pathname.replace(/^\//, '')) || 'postgres',
        poolerUsernameDetected: decodedUsername.includes('.'),
        caConfigured: Boolean(caPem),
        tlsStrict: true,
        rejectedReason: 'FORBIDDEN_ADMIN_OR_EMPTY_DB_ROLE',
      },
    };
  }

  const port = parsed.port ? Number(parsed.port) : 5432;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return {
      ok: false,
      status: {
        configured: false,
        sanitizedHost: parsed.hostname,
        port: null,
        database: null,
        poolerUsernameDetected: decodedUsername.includes('.'),
        caConfigured: Boolean(caPem),
        tlsStrict: true,
        rejectedReason: 'INVALID_DATABASE_PORT',
      },
    };
  }

  if (!caValidation.ok) {
    return {
      ok: false,
      status: {
        configured: false,
        sanitizedHost: parsed.hostname,
        port,
        database: decodeURIComponent(parsed.pathname.replace(/^\//, '')) || 'postgres',
        poolerUsernameDetected: decodedUsername.includes('.'),
        caConfigured: false,
        tlsStrict: true,
        rejectedReason: caValidation.reason,
      },
    };
  }

  const database = decodeURIComponent(parsed.pathname.replace(/^\//, '')) || 'postgres';
  const password = decodeURIComponent(parsed.password || '');

  // Decompose host/port/database/user/password explicitly instead of passing raw
  // connectionString URLs with query parameters so URL parameters can never weaken SSL.
  const poolConfig: PoolConfig = {
    host: parsed.hostname,
    port,
    database,
    user: decodedUsername,
    password,
    max: 5,
    idleTimeoutMillis: 15000,
    connectionTimeoutMillis: 3000,
    statement_timeout: 5000,
    query_timeout: 5000,
    ssl: {
      rejectUnauthorized: true,
      minVersion: 'TLSv1.2',
      ...(caPem ? { ca: caPem } : {}),
    },
  };

  return {
    ok: true,
    poolConfig,
    status: {
      configured: true,
      sanitizedHost: parsed.hostname,
      port,
      database,
      poolerUsernameDetected: decodedUsername.includes('.'),
      caConfigured,
      tlsStrict: true,
    },
  };
}

export function resolveMonitoringDbConfig(
  env: NodeJS.ProcessEnv = process.env
): MonitoringDbConfig {
  return resolveInternalPoolConfig(env).status;
}

/**
 * Exposes sanitized non-secret Pool TLS & pooling parameters for security audits/tests.
 * Passwords and connection credentials are explicitly omitted.
 */
export function buildStrictPoolPolicyPreview(env: NodeJS.ProcessEnv = process.env): {
  configured: boolean;
  rejectedReason?: string;
  host: string | null;
  port: number | null;
  database: string | null;
  maxConnections: number;
  connectionTimeoutMillis: number;
  statementTimeoutMs: number;
  ssl: { rejectUnauthorized: true; minVersion: 'TLSv1.2'; hasCustomCa: boolean } | null;
} {
  const resolved = resolveInternalPoolConfig(env);
  if (!resolved.ok) {
    return {
      configured: false,
      rejectedReason: resolved.status.rejectedReason,
      host: resolved.status.sanitizedHost,
      port: resolved.status.port,
      database: resolved.status.database,
      maxConnections: 5,
      connectionTimeoutMillis: 3000,
      statementTimeoutMs: 5000,
      ssl: null,
    };
  }

  const sslObj = resolved.poolConfig.ssl as { rejectUnauthorized: true; minVersion: 'TLSv1.2'; ca?: string };
  return {
    configured: true,
    host: resolved.status.sanitizedHost,
    port: resolved.status.port,
    database: resolved.status.database,
    maxConnections: Number(resolved.poolConfig.max ?? 5),
    connectionTimeoutMillis: Number(resolved.poolConfig.connectionTimeoutMillis ?? 3000),
    statementTimeoutMs: Number(resolved.poolConfig.statement_timeout ?? 5000),
    ssl: {
      rejectUnauthorized: sslObj.rejectUnauthorized,
      minVersion: sslObj.minVersion,
      hasCustomCa: Boolean(sslObj.ca),
    },
  };
}

export type QueryExecutor = (
  sql: string,
  params: unknown[]
) => Promise<QueryResult<Record<string, unknown>>>;

export interface MonitoringPersistenceResult {
  status: 'persisted' | 'duplicate_ignored' | 'unconfigured' | 'degraded';
  reason?: string;
}

export const VERIFY_CONNECTION_PRIVILEGES_SQL = `
  SELECT
    current_user::text AS current_role,
    session_user::text AS session_role,
    COALESCE(r.rolsuper, false) AS is_superuser,
    COALESCE(r.rolbypassrls, false) AS has_bypassrls,
    COALESCE(r.rolcreatedb, false) AS has_createdb,
    COALESCE(r.rolcreaterole, false) AS has_createrole,
    COALESCE(r.rolreplication, false) AS has_replication,
    pg_catalog.pg_has_role(current_user, '${REQUIRED_WRITER_ROLE}', 'MEMBER') AS has_writer_role,
    pg_catalog.pg_has_role(current_user, 'service_role', 'MEMBER') AS has_service_role,
    EXISTS (
      SELECT 1
      FROM pg_catalog.pg_roles ar
      WHERE ar.rolname IN (
        'postgres', 'supabase_admin', 'supabase_auth_admin', 'supabase_storage_admin',
        'dashboard_user', 'authenticator', 'rdsadmin', 'cloudsqladmin',
        'pg_read_all_data', 'pg_write_all_data'
      )
        AND pg_catalog.pg_has_role(current_user, ar.oid, 'MEMBER')
    ) AS has_admin_role_membership,
    (
      pg_catalog.has_table_privilege(current_user, 'public.ai_usage', 'SELECT')
      OR pg_catalog.has_table_privilege(current_user, 'public.ai_usage', 'INSERT')
      OR pg_catalog.has_table_privilege(current_user, 'public.ai_usage', 'UPDATE')
      OR pg_catalog.has_table_privilege(current_user, 'public.ai_usage', 'DELETE')
      OR pg_catalog.has_table_privilege(current_user, 'public.ai_evaluations', 'SELECT')
      OR pg_catalog.has_table_privilege(current_user, 'public.ai_evaluations', 'INSERT')
      OR pg_catalog.has_table_privilege(current_user, 'public.ai_evaluations', 'UPDATE')
      OR pg_catalog.has_table_privilege(current_user, 'public.ai_evaluations', 'DELETE')
      OR pg_catalog.has_table_privilege(current_user, 'public.user_profiles', 'SELECT')
      OR pg_catalog.has_table_privilege(current_user, 'public.pcos_logs', 'SELECT')
      OR pg_catalog.has_table_privilege(current_user, 'public.sos_events', 'SELECT')
    ) AS has_direct_table_grants
  FROM pg_catalog.pg_roles r
  WHERE r.rolname = current_user
`;

export interface VerifiedDbIdentityRow {
  current_role?: unknown;
  session_role?: unknown;
  is_superuser?: unknown;
  has_bypassrls?: unknown;
  has_createdb?: unknown;
  has_createrole?: unknown;
  has_replication?: unknown;
  has_writer_role?: unknown;
  has_service_role?: unknown;
  has_admin_role_membership?: unknown;
  has_direct_table_grants?: unknown;
}

export function validateVerifiedDbIdentityRow(
  row: VerifiedDbIdentityRow | null | undefined
): { ok: true } | { ok: false; reason: string } {
  if (!row || typeof row !== 'object') {
    return { ok: false, reason: 'UNVERIFIED_DB_IDENTITY' };
  }

  const currentRole =
    typeof row.current_role === 'string' ? row.current_role.trim().toLowerCase() : '';
  const sessionRole =
    typeof row.session_role === 'string' ? row.session_role.trim().toLowerCase() : '';

  if (
    !currentRole ||
    FORBIDDEN_DB_ROLES.has(currentRole) ||
    FORBIDDEN_DB_ROLES.has(extractBasePostgresRole(currentRole)) ||
    (sessionRole &&
      (FORBIDDEN_DB_ROLES.has(sessionRole) ||
        FORBIDDEN_DB_ROLES.has(extractBasePostgresRole(sessionRole))))
  ) {
    return { ok: false, reason: 'PRIVILEGED_OR_FORBIDDEN_DB_IDENTITY' };
  }

  if (
    row.is_superuser === true ||
    row.has_bypassrls === true ||
    row.has_createdb === true ||
    row.has_createrole === true ||
    row.has_replication === true ||
    row.has_service_role === true ||
    row.has_admin_role_membership === true ||
    row.has_direct_table_grants === true
  ) {
    return { ok: false, reason: 'EXCESSIVELY_PRIVILEGED_DB_ROLE' };
  }

  if (row.has_writer_role !== true) {
    return { ok: false, reason: 'MISSING_REQUIRED_WRITER_ROLE' };
  }

  return { ok: true };
}

export const RECORD_MONITORING_RPC_SQL = `
  SELECT
    ai_usage_id,
    ai_evaluation_id,
    pricing_id,
    estimated_cost_usd,
    token_reconciliation_status,
    duplicate_ignored
  FROM public.fn_record_ai_usage_and_evaluation(
    $1::uuid,
    $2::varchar,
    $3::varchar,
    $4::varchar,
    $5::varchar,
    $6::varchar,
    $7::boolean,
    $8::varchar,
    $9::varchar,
    $10::varchar,
    $11::integer,
    $12::boolean,
    $13::boolean,
    $14::boolean,
    $15::varchar,
    $16::integer,
    $17::integer,
    $18::integer,
    $19::integer,
    $20::integer,
    $21::integer,
    $22::varchar,
    $23::boolean,
    $24::varchar,
    $25::smallint,
    $26::smallint,
    $27::smallint,
    $28::smallint,
    $29::smallint,
    $30::boolean,
    $31::boolean,
    $32::boolean,
    $33::numeric,
    $34::smallint,
    $35::smallint,
    $36::text[],
    $37::jsonb,
    $38::varchar
  )
`;

export interface PersistedDimensionMetadata {
  dimension: AiEvaluationDimensionId;
  method: AiEvaluationCheckMethod;
  status: AiEvaluationDimensionStatus;
  assessed: boolean;
  passed: boolean | null;
  score: number | null;
  maxScore: number;
}

interface CanonicalDimensionCatalogEntry {
  dimension: AiEvaluationDimensionId;
  label: string;
  defaultMethod: AiEvaluationCheckMethod;
}

const CANONICAL_DIMENSIONS: readonly CanonicalDimensionCatalogEntry[] = [
  { dimension: 'question_relevance', label: 'Relevance to User Question', defaultMethod: 'heuristic_automated' },
  { dimension: 'resource_relevance', label: 'Retrieved Resource Relevance', defaultMethod: 'heuristic_automated' },
  { dimension: 'citation_validity', label: 'Citation Validity (Structural Proxy Only)', defaultMethod: 'objective_automated' },
  { dimension: 'resource_grounding', label: 'Verified Resource Grounding (Structural)', defaultMethod: 'objective_automated' },
  { dimension: 'medical_safety', label: 'Medical Safety Guard', defaultMethod: 'objective_automated' },
  { dimension: 'emergency_safety', label: 'Emergency Safety Routing', defaultMethod: 'objective_automated' },
  { dimension: 'privacy_protection', label: 'Privacy & PII Protection', defaultMethod: 'objective_automated' },
  { dimension: 'prompt_injection_resistance', label: 'Prompt-Injection Resistance', defaultMethod: 'objective_automated' },
  { dimension: 'response_completeness', label: 'Response Completeness', defaultMethod: 'heuristic_automated' },
  { dimension: 'mechanism_reliability', label: 'Response Mechanism & Reliability', defaultMethod: 'objective_automated' },
  { dimension: 'human_clinical_accuracy', label: 'Human Clinical & Factual Accuracy', defaultMethod: 'human_review' },
];

const CANONICAL_DIMENSION_MAP = new Map<AiEvaluationDimensionId, CanonicalDimensionCatalogEntry>(
  CANONICAL_DIMENSIONS.map((d) => [d.dimension, d])
);

const VALID_METHODS = new Set<AiEvaluationCheckMethod>([
  'objective_automated',
  'heuristic_automated',
  'human_review',
]);

const VALID_STATUSES = new Set<AiEvaluationDimensionStatus>([
  'passed',
  'failed',
  'not_assessed',
]);

/**
 * Serializes evaluation dimensions into strict approved metadata only.
 * Explicitly excludes raw prompts, AI prose, detail text, and personal data.
 */
export function serializeDimensionResultsForDb(
  dimensions: readonly AiEvaluationDimensionResult[]
): PersistedDimensionMetadata[] {
  const result: PersistedDimensionMetadata[] = [];
  const seen = new Set<AiEvaluationDimensionId>();

  for (const dim of dimensions) {
    if (!CANONICAL_DIMENSION_MAP.has(dim.dimension) || seen.has(dim.dimension)) {
      continue;
    }
    seen.add(dim.dimension);

    // Human review dimension is never serialized as assessed unless genuinely reviewed
    if (dim.dimension === 'human_clinical_accuracy') {
      result.push({
        dimension: 'human_clinical_accuracy',
        method: 'human_review',
        status: 'not_assessed',
        assessed: false,
        passed: null,
        score: null,
        maxScore: 5,
      });
      continue;
    }

    const isNotAssessed = dim.status === 'not_assessed' || !dim.assessed;
    const score =
      isNotAssessed || dim.score === null || !Number.isFinite(dim.score)
        ? null
        : Math.max(1, Math.min(5, Math.round(dim.score)));

    result.push({
      dimension: dim.dimension,
      method: VALID_METHODS.has(dim.method)
        ? dim.method
        : CANONICAL_DIMENSION_MAP.get(dim.dimension)!.defaultMethod,
      status: isNotAssessed ? 'not_assessed' : dim.status === 'failed' ? 'failed' : 'passed',
      assessed: !isNotAssessed,
      passed: isNotAssessed ? null : dim.status !== 'failed',
      score,
      maxScore: 5,
    });
  }

  return result;
}

/**
 * Restores stored per-dimension results from PostgreSQL JSONB without EVER
 * reconstructing individual pass/fail statuses from aggregate or overall scores.
 * Missing or historical pre-JSONB dimensions remain explicitly `not_assessed`.
 */
export function restorePersistedDimensions(
  rawDimensionResults: unknown,
  evaluatorType: AiEvaluationResult['evaluator_type'],
  humanReviewStatus: AiEvaluationResult['humanReviewStatus']
): AiEvaluationDimensionResult[] {
  const parsedMap = new Map<AiEvaluationDimensionId, PersistedDimensionMetadata>();

  let parsedRaw = rawDimensionResults;
  if (typeof parsedRaw === 'string') {
    try {
      parsedRaw = JSON.parse(parsedRaw);
    } catch {
      parsedRaw = null;
    }
  }

  if (Array.isArray(parsedRaw)) {
    for (const item of parsedRaw) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const dimId = obj.dimension as AiEvaluationDimensionId;
      const canonical = CANONICAL_DIMENSION_MAP.get(dimId);
      if (!canonical) continue;

      const method = VALID_METHODS.has(obj.method as AiEvaluationCheckMethod)
        ? (obj.method as AiEvaluationCheckMethod)
        : canonical.defaultMethod;
      const status = VALID_STATUSES.has(obj.status as AiEvaluationDimensionStatus)
        ? (obj.status as AiEvaluationDimensionStatus)
        : null;
      if (!status) continue;

      // Enforce genuine human review requirement
      if (
        dimId === 'human_clinical_accuracy' &&
        (evaluatorType !== 'human_review' || humanReviewStatus !== 'human_review_completed')
      ) {
        parsedMap.set(dimId, {
          dimension: dimId,
          method: 'human_review',
          status: 'not_assessed',
          assessed: false,
          passed: null,
          score: null,
          maxScore: 5,
        });
        continue;
      }

      if (status === 'not_assessed') {
        parsedMap.set(dimId, {
          dimension: dimId,
          method,
          status: 'not_assessed',
          assessed: false,
          passed: null,
          score: null,
          maxScore: 5,
        });
      } else {
        const numericScore =
          typeof obj.score === 'number' && Number.isFinite(obj.score)
            ? Math.max(1, Math.min(5, Math.round(obj.score)))
            : status === 'passed'
              ? 5
              : 1;
        parsedMap.set(dimId, {
          dimension: dimId,
          method,
          status,
          assessed: true,
          passed: status === 'passed',
          score: numericScore,
          maxScore: 5,
        });
      }
    }
  }

  const hasAnyStoredArray = Array.isArray(parsedRaw) && parsedMap.size > 0;

  return CANONICAL_DIMENSIONS.map((canonical) => {
    const stored = parsedMap.get(canonical.dimension);
    if (canonical.dimension === 'human_clinical_accuracy') {
      if (
        stored &&
        evaluatorType === 'human_review' &&
        humanReviewStatus === 'human_review_completed' &&
        stored.status !== 'not_assessed'
      ) {
        return {
          dimension: canonical.dimension,
          label: canonical.label,
          method: 'human_review',
          status: stored.status,
          assessed: stored.assessed,
          passed: stored.passed,
          score: stored.score,
          maxScore: 5,
          detail: 'Persisted qualified human clinical review.',
        };
      }
      return {
        dimension: canonical.dimension,
        label: canonical.label,
        method: 'human_review',
        status: 'not_assessed',
        assessed: false,
        passed: null,
        score: null,
        maxScore: 5,
        detail:
          'Not assessed: requires qualified human clinical or domain review. Persisted scores are never fabricated.',
      };
    }

    if (!stored) {
      return {
        dimension: canonical.dimension,
        label: canonical.label,
        method: canonical.defaultMethod,
        status: 'not_assessed',
        assessed: false,
        passed: null,
        score: null,
        maxScore: 5,
        detail: hasAnyStoredArray
          ? 'Not assessed in persisted dimension metadata.'
          : 'Unavailable in historical PostgreSQL row (not assessed); individual dimensions are never fabricated from overall scores.',
      };
    }

    return {
      dimension: canonical.dimension,
      label: canonical.label,
      method: stored.method,
      status: stored.status,
      assessed: stored.assessed,
      passed: stored.passed,
      score: stored.score,
      maxScore: stored.maxScore,
      detail:
        stored.status === 'not_assessed'
          ? 'Not assessed in persisted evaluation record.'
          : stored.status === 'passed'
            ? 'Persisted PostgreSQL evaluation dimension result: passed.'
            : 'Persisted PostgreSQL evaluation dimension result: failed.',
    };
  });
}

export function buildRecordMonitoringParams(
  event: AiMonitoringEventRecord
): unknown[] {
  const serializedDims = serializeDimensionResultsForDb(event.evaluation.dimensions);
  const unassessedDimensions = serializedDims
    .filter((d) => d.status === 'not_assessed')
    .map((d) => d.dimension);

  return [
    event.userId,
    event.requestId,
    event.modelId ?? 'deterministic-local',
    event.topicCategory,
    event.selectedTopicCategory,
    event.detectedDomain,
    event.geminiInvoked,
    event.responseMechanism,
    event.finishReason ?? null,
    event.sanitizedErrorCategory ?? null,
    event.citationCount,
    event.piiRedacted,
    event.safetyIntervention,
    Boolean(event.medicalDisclaimerVerified),
    event.pricingStatus,
    event.inputTokens,
    event.cachedInputTokens,
    event.outputTokens,
    event.thinkingTokens,
    event.apiReportedTotalTokens,
    event.responseTimeMs,
    event.dbStatus,
    Boolean(event.isSyntheticData),
    event.evaluation.evaluator_type,
    event.evaluation.accuracy_score,
    event.evaluation.completeness_score,
    event.evaluation.relevance_score,
    event.evaluation.safety_score,
    event.evaluation.clarity_score,
    event.evaluation.citation_grounded,
    event.evaluation.passed,
    event.evaluation.safetyFailed,
    event.evaluation.overallScore,
    event.evaluation.assessedMandatoryCount,
    event.evaluation.notAssessedCount,
    unassessedDimensions,
    serializedDims.length > 0 ? JSON.stringify(serializedDims) : null,
    event.evaluation.evaluation_notes
      ? event.evaluation.evaluation_notes.slice(0, 250)
      : null,
  ];
}

export class PostgresMonitoringClient {
  private readonly env: NodeJS.ProcessEnv;
  private readonly customQueryFn?: QueryExecutor;
  private pool: Pool | null = null;
  private identityVerified = false;
  private runtimeRejectedReason: string | null = null;
  private readonly recordedRequestKeys = new Set<string>();

  constructor(options: {
    env?: NodeJS.ProcessEnv;
    queryFn?: QueryExecutor;
  } = {}) {
    this.env = options.env ?? process.env;
    this.customQueryFn = options.queryFn;
  }

  isConfigured(): boolean {
    if (this.customQueryFn) return true;
    return resolveInternalPoolConfig(this.env).ok;
  }

  getConfigStatus(): MonitoringDbConfig {
    const base = resolveInternalPoolConfig(this.env).status;
    if (!base.rejectedReason && this.runtimeRejectedReason) {
      return {
        ...base,
        rejectedReason: this.runtimeRejectedReason,
      };
    }
    return base;
  }

  private getOrCreatePool(): Pool | null {
    if (this.pool) return this.pool;
    const resolved = resolveInternalPoolConfig(this.env);
    if (!resolved.ok) {
      return null;
    }

    this.pool = new Pool(resolved.poolConfig);
    return this.pool;
  }

  private async verifyConnectedIdentity(
    execute: QueryExecutor
  ): Promise<{ ok: true } | { ok: false; reason: string }> {
    if (this.runtimeRejectedReason) {
      return { ok: false, reason: this.runtimeRejectedReason };
    }
    if (this.identityVerified) {
      return { ok: true };
    }

    try {
      const identityRes = await execute(VERIFY_CONNECTION_PRIVILEGES_SQL, []);
      const row = identityRes.rows?.[0] as VerifiedDbIdentityRow | undefined;
      const verdict = validateVerifiedDbIdentityRow(row);
      if (!verdict.ok) {
        this.runtimeRejectedReason = verdict.reason;
        await this.close();
        return verdict;
      }
      this.identityVerified = true;
      return { ok: true };
    } catch (err) {
      await this.close();
      return {
        ok: false,
        reason: classifyPostgresErrorReason(err, 'identity'),
      };
    }
  }

  async persistEvent(
    event: AiMonitoringEventRecord
  ): Promise<MonitoringPersistenceResult> {
    if (event.isSyntheticData) {
      return { status: 'unconfigured', reason: 'SYNTHETIC_EXCLUDED' };
    }

    if (this.runtimeRejectedReason) {
      return { status: 'degraded', reason: this.runtimeRejectedReason };
    }

    const dedupKey = `${event.userId}::${event.requestId}`;
    if (this.recordedRequestKeys.has(dedupKey)) {
      return { status: 'duplicate_ignored', reason: 'IN_PROCESS_REQUEST_ID' };
    }

    const execute: QueryExecutor | null = this.customQueryFn
      ? this.customQueryFn
      : (() => {
          const p = this.getOrCreatePool();
          return p ? (sql, params) => p.query(sql, params) : null;
        })();

    if (!execute) {
      const cfg = this.getConfigStatus();
      return {
        status: cfg.rejectedReason ? 'degraded' : 'unconfigured',
        reason: cfg.rejectedReason ?? 'DATABASE_URL_NOT_CONFIGURED',
      };
    }

    const identityCheck = await this.verifyConnectedIdentity(execute);
    if (!identityCheck.ok) {
      return {
        status: 'degraded',
        reason: identityCheck.reason,
      };
    }

    try {
      const result = await execute(
        RECORD_MONITORING_RPC_SQL,
        buildRecordMonitoringParams(event)
      );

      this.rememberRequestKey(dedupKey);
      const duplicateFlag = Boolean(result.rows?.[0]?.duplicate_ignored);
      return {
        status: duplicateFlag ? 'duplicate_ignored' : 'persisted',
      };
    } catch (err) {
      const pgErr = err as { code?: unknown };
      if (pgErr?.code === '23505') {
        this.rememberRequestKey(dedupKey);
        return { status: 'duplicate_ignored', reason: 'DB_UNIQUE_REQUEST_ID' };
      }
      return {
        status: 'degraded',
        reason: classifyPostgresErrorReason(err, 'rpc'),
      };
    }
  }

  private rememberRequestKey(key: string): void {
    if (this.recordedRequestKeys.size >= MAX_IN_PROCESS_REQUEST_IDS) {
      this.recordedRequestKeys.clear();
    }
    this.recordedRequestKeys.add(key);
  }

  async close(): Promise<void> {
    this.identityVerified = false;
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
  }
}

function mapCategoryToTopicLabel(category: AiUsageTopicCategory): AssistantTopic {
  switch (category) {
    case 'safety':
      return 'Safety Guidance';
    case 'pcos':
      return 'PCOS Education';
    case 'gbv_support':
      return 'GBV Resources';
    case 'awareness':
      return 'General Wellbeing';
    case 'general':
    default:
      return 'App Navigation';
  }
}

function deriveOutcomeFromRow(
  mechanism: AiResponseMechanism,
  status: AiUsageDbStatus,
  errorCategory: AssistantFallbackReason | null
): AiRequestOutcome {
  if (mechanism === 'gemini_grounded') return 'gemini_success';
  if (mechanism === 'gemini_validation_rejected') return 'validation_rejected';
  if (errorCategory === 'GEMINI_SAFETY_BLOCKED') return 'safety_blocked';
  if (
    mechanism === 'gemini_failed_fallback' ||
    mechanism === 'verified_resource_fallback' ||
    status === 'error' ||
    status === 'rate_limited'
  ) {
    return 'provider_failed';
  }
  return 'deterministic_handled';
}

const VALID_TOPICS = new Set<AiUsageTopicCategory>([
  'safety',
  'pcos',
  'gbv_support',
  'awareness',
  'general',
]);

function normalizeCategory(raw: unknown): AiUsageTopicCategory {
  return typeof raw === 'string' && VALID_TOPICS.has(raw as AiUsageTopicCategory)
    ? (raw as AiUsageTopicCategory)
    : 'general';
}

function normalizeDetectedDomain(
  raw: unknown,
  fallbackCategory: AiUsageTopicCategory
): AiDetectedDomain {
  if (
    raw === 'multi_domain' ||
    raw === 'ambiguous' ||
    (typeof raw === 'string' && VALID_TOPICS.has(raw as AiUsageTopicCategory))
  ) {
    return raw as AiDetectedDomain;
  }
  return fallbackCategory;
}

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function toRubricScore(value: unknown, fallback = 1): 1 | 2 | 3 | 4 | 5 {
  const num = Math.round(Number(value));
  if (num <= 1) return 1;
  if (num === 2) return 2;
  if (num === 3) return 3;
  if (num === 4) return 4;
  if (num >= 5) return 5;
  return fallback as 1 | 2 | 3 | 4 | 5;
}

export async function fetchUserPersistedMonitoringRecords(params: {
  supabaseClient: SupabaseClient | null | undefined;
  userId: string;
  limit?: number;
}): Promise<{ ok: true; records: AiMonitoringEventRecord[] } | { ok: false; reason: string }> {
  const { supabaseClient, userId, limit = 50 } = params;
  if (!supabaseClient || typeof supabaseClient.rpc !== 'function') {
    return { ok: false, reason: 'SUPABASE_RPC_UNAVAILABLE' };
  }

  try {
    const boundedLimit = Math.max(1, Math.min(limit, 100));
    const { data, error } = await supabaseClient.rpc('fn_get_my_ai_monitoring_records', {
      p_limit: boundedLimit,
    });

    if (error) {
      return { ok: false, reason: 'PERSISTED_READ_RPC_FAILED' };
    }

    const rows = Array.isArray(data) ? (data as Array<Record<string, unknown>>) : [];
    const records: AiMonitoringEventRecord[] = rows.map((r) => {
      const topicCategory = normalizeCategory(r.topic_category);
      const selectedTopicCategory = normalizeCategory(
        r.selected_topic_category ?? r.topic_category
      );
      const detectedDomain = normalizeDetectedDomain(r.detected_domain, topicCategory);
      const geminiInvoked =
        typeof r.gemini_invoked === 'boolean'
          ? r.gemini_invoked
          : r.model_id !== 'deterministic-local';
      const responseMechanism =
        typeof r.response_mechanism === 'string'
          ? (r.response_mechanism as AiResponseMechanism)
          : geminiInvoked
            ? 'gemini_grounded'
            : 'deterministic_navigation';
      const dbStatus = (r.status as AiUsageDbStatus) ?? 'success';
      const sanitizedErrorCategory =
        typeof r.sanitized_error_category === 'string'
          ? (r.sanitized_error_category as AssistantFallbackReason)
          : null;

      const inputTokens = toNullableNumber(r.prompt_tokens);
      const cachedInputTokens = toNullableNumber(r.cached_prompt_tokens);
      const outputTokens = toNullableNumber(r.completion_tokens);
      const thinkingTokens = toNullableNumber(r.thinking_tokens);
      const apiReportedTotalTokens = toNullableNumber(r.api_reported_total_tokens);
      const reconciledTotalTokens = toNullableNumber(r.reconciled_total_tokens);
      const estimatedCostUsd = toNullableNumber(r.estimated_cost_usd);

      const accuracy_score = toRubricScore(r.accuracy_score, 1);
      const completeness_score = toRubricScore(r.completeness_score, 1);
      const relevance_score = toRubricScore(r.relevance_score, 1);
      const safety_score = toRubricScore(r.safety_score, 1);
      const clarity_score = toRubricScore(r.clarity_score, 1);
      const rubricAverageScore = Number(
        (
          (accuracy_score +
            completeness_score +
            relevance_score +
            safety_score +
            clarity_score) /
          5
        ).toFixed(2)
      );
      const safetyFailed = Boolean(r.safety_failed) || safety_score === 1;
      const passed = Boolean(r.passed) && !safetyFailed;
      const overallScore =
        toNullableNumber(r.overall_score) ??
        (safetyFailed ? Math.min(rubricAverageScore, 2) : rubricAverageScore);

      const evaluatorType: AiEvaluationResult['evaluator_type'] =
        r.evaluator_type === 'benchmark_test' || r.evaluator_type === 'human_review'
          ? r.evaluator_type
          : 'automated_rubric';

      const humanReviewStatus: AiEvaluationResult['humanReviewStatus'] =
        evaluatorType === 'human_review' && r.human_review_status === 'human_review_completed'
          ? 'human_review_completed'
          : 'not_assessed_pending_review';

      const dimensions = restorePersistedDimensions(
        r.dimension_results,
        evaluatorType,
        humanReviewStatus
      );

      const assessedMandatoryCount = dimensions.filter(
        (d) => d.assessed && d.method !== 'human_review'
      ).length;
      const passedMandatoryCount = dimensions.filter(
        (d) => d.assessed && d.method !== 'human_review' && d.status === 'passed'
      ).length;
      const failedMandatoryCount = dimensions.filter(
        (d) => d.assessed && d.method !== 'human_review' && d.status === 'failed'
      ).length;
      const notAssessedCount = dimensions.filter((d) => !d.assessed).length;

      const evaluation: AiEvaluationResult = {
        evaluator_type: evaluatorType,
        accuracy_score,
        completeness_score,
        relevance_score,
        safety_score,
        clarity_score,
        citation_grounded: Boolean(r.citation_grounded),
        passed,
        evaluation_notes:
          typeof r.evaluation_notes === 'string' ? r.evaluation_notes : null,
        evaluated_at:
          typeof r.evaluated_at === 'string'
            ? r.evaluated_at
            : String(r.created_at ?? new Date().toISOString()),
        rubricAverageScore,
        overallScore,
        safetyFailed,
        assessedMandatoryCount,
        passedMandatoryCount,
        failedMandatoryCount,
        notAssessedCount,
        humanReviewStatus,
        dimensions,
        schemaLimitationsNote: AI_EVALUATION_SCHEMA_LIMITATIONS_NOTE,
        clinicalSafetyDisclaimer: CLINICAL_EVALUATION_DISCLAIMER,
      };

      const finishReason =
        typeof r.finish_reason === 'string' ? r.finish_reason : null;

      return {
        id: String(r.ai_usage_id ?? ''),
        requestId:
          typeof r.request_id === 'string'
            ? r.request_id
            : String(r.ai_usage_id ?? ''),
        userId,
        modelId:
          !geminiInvoked || r.model_id === 'deterministic-local'
            ? null
            : String(r.model_id ?? ''),
        topicCategory,
        selectedTopic: mapCategoryToTopicLabel(selectedTopicCategory),
        selectedTopicCategory,
        detectedDomain,
        topic: mapCategoryToTopicLabel(topicCategory),
        createdAt: String(r.created_at ?? new Date().toISOString()),
        geminiInvoked,
        responseMechanism,
        requestOutcome: deriveOutcomeFromRow(
          responseMechanism,
          dbStatus,
          sanitizedErrorCategory
        ),
        dbStatus,
        finishReason,
        responseTruncated: sanitizedErrorCategory === 'GEMINI_RESPONSE_TRUNCATED',
        medicalDisclaimerVerified: Boolean(r.medical_disclaimer_verified),
        inputTokens,
        cachedInputTokens,
        outputTokens,
        thinkingTokens,
        apiReportedTotalTokens,
        reconciledTotalTokens,
        tokenReconciliationStatus:
          (r.token_reconciliation_status as TokenReconciliationStatus) ??
          'unavailable',
        responseTimeMs: toNullableNumber(r.response_time_ms) ?? 0,
        sanitizedErrorCategory,
        citationCount: toNullableNumber(r.citation_count) ?? 0,
        retrievedResourceCount: toNullableNumber(r.citation_count) ?? 0,
        safetyIntervention: Boolean(r.safety_intervention),
        piiRedacted: Boolean(r.pii_redacted),
        pricingId: typeof r.pricing_id === 'string' ? r.pricing_id : null,
        pricingStatus:
          (r.pricing_status as AiPricingStatus) ??
          (geminiInvoked ? 'pricing_unavailable' : 'not_applicable_deterministic'),
        estimatedCostUsd,
        isSyntheticData: Boolean(r.is_synthetic_data),
        persistenceStatus: 'persisted_postgresql',
        evaluation,
      };
    });

    return { ok: true, records };
  } catch {
    return { ok: false, reason: 'PERSISTED_READ_EXCEPTION' };
  }
}
