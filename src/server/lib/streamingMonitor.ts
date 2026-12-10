import fs from 'node:fs';
import path from 'node:path';

export interface StreamingWindowAggregate {
  windowStart: string;
  windowEnd: string;
  eventType: string;
  validEventCount: number;
  avgAccuracyMeters: number | null;
  maxAccuracyMeters: number | null;
}

export interface StreamingRejectedSample {
  eventId: string | null;
  reason: string;
  recordedAt: string | null;
}

export interface StreamingMonitorSummary {
  available: boolean;
  isSyntheticOnly: true;
  operationalDatabaseIsolated: true;
  outputDir: string;
  generatedAt: string | null;
  sourceBatchCount: number;
  totalEventsProcessed: number;
  validEventCount: number;
  rejectedEventCount: number;
  duplicateDroppedCount: number;
  rejectionReasons: Record<string, number>;
  windowedAggregates: StreamingWindowAggregate[];
  rejectedSamples: StreamingRejectedSample[];
  note: string;
}

export function getStreamingSummary(outputDirOverride?: string): StreamingMonitorSummary {
  const configuredDir =
    outputDirOverride ??
    process.env.STREAMING_OUTPUT_DIR?.trim() ??
    'streaming/output';

  const resolvedDir = path.resolve(process.cwd(), configuredDir);
  const metricsPath = path.join(resolvedDir, 'latest_metrics.json');

  if (!fs.existsSync(metricsPath)) {
    return {
      available: false,
      isSyntheticOnly: true,
      operationalDatabaseIsolated: true,
      outputDir: configuredDir,
      generatedAt: null,
      sourceBatchCount: 0,
      totalEventsProcessed: 0,
      validEventCount: 0,
      rejectedEventCount: 0,
      duplicateDroppedCount: 0,
      rejectionReasons: {},
      windowedAggregates: [],
      rejectedSamples: [],
      note:
        'No synthetic PySpark streaming summary file found yet. Run streaming/producer.py and streaming/stream_processor.py locally to generate synthetic micro-batch telemetry.',
    };
  }

  try {
    const raw = fs.readFileSync(metricsPath, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, unknown>;

    if (parsed.is_synthetic !== true) {
      return {
        available: false,
        isSyntheticOnly: true,
        operationalDatabaseIsolated: true,
        outputDir: configuredDir,
        generatedAt: null,
        sourceBatchCount: 0,
        totalEventsProcessed: 0,
        validEventCount: 0,
        rejectedEventCount: 0,
        duplicateDroppedCount: 0,
        rejectionReasons: {},
        windowedAggregates: [],
        rejectedSamples: [],
        note:
          'Streaming output summary rejected because is_synthetic flag was not explicitly true.',
      };
    }

    const aggregates = Array.isArray(parsed.windowed_aggregates)
      ? (parsed.windowed_aggregates as Array<Record<string, unknown>>).slice(0, 20).map((row) => ({
          windowStart: String(row.window_start ?? ''),
          windowEnd: String(row.window_end ?? ''),
          eventType: String(row.event_type ?? 'synthetic_heartbeat'),
          validEventCount: Number(row.valid_event_count ?? 0),
          avgAccuracyMeters:
            typeof row.avg_accuracy_meters === 'number' ? row.avg_accuracy_meters : null,
          maxAccuracyMeters:
            typeof row.max_accuracy_meters === 'number' ? row.max_accuracy_meters : null,
        }))
      : [];

    const rejectedSamples = Array.isArray(parsed.rejected_samples)
      ? (parsed.rejected_samples as Array<Record<string, unknown>>).slice(0, 10).map((row) => ({
          eventId: typeof row.event_id === 'string' ? row.event_id : null,
          reason: String(row.reason ?? 'VALIDATION_FAILED'),
          recordedAt: typeof row.recorded_at === 'string' ? row.recorded_at : null,
        }))
      : [];

    return {
      available: true,
      isSyntheticOnly: true,
      operationalDatabaseIsolated: true,
      outputDir: configuredDir,
      generatedAt: typeof parsed.generated_at === 'string' ? parsed.generated_at : null,
      sourceBatchCount: Number(parsed.source_batch_count ?? 0),
      totalEventsProcessed: Number(parsed.total_events_processed ?? 0),
      validEventCount: Number(parsed.valid_event_count ?? 0),
      rejectedEventCount: Number(parsed.rejected_event_count ?? 0),
      duplicateDroppedCount: Number(parsed.duplicate_dropped_count ?? 0),
      rejectionReasons:
        parsed.rejection_reasons && typeof parsed.rejection_reasons === 'object'
          ? (parsed.rejection_reasons as Record<string, number>)
          : {},
      windowedAggregates: aggregates,
      rejectedSamples,
      note:
        'Displays non-sensitive synthetic PySpark Structured Streaming metrics only. Operational SOS location data is never mixed with synthetic streaming fixtures.',
    };
  } catch {
    return {
      available: false,
      isSyntheticOnly: true,
      operationalDatabaseIsolated: true,
      outputDir: configuredDir,
      generatedAt: null,
      sourceBatchCount: 0,
      totalEventsProcessed: 0,
      validEventCount: 0,
      rejectedEventCount: 0,
      duplicateDroppedCount: 0,
      rejectionReasons: {},
      windowedAggregates: [],
      rejectedSamples: [],
      note: 'Unable to parse local synthetic streaming summary file.',
    };
  }
}
