import type { PcosLogRecord, PcosMoodCategory } from '../../types/safestride';

export function validatePcosDateFilterRange(
  startDate: string,
  endDate: string
): string | null {
  if (startDate && endDate && startDate > endDate) {
    return 'Invalid date range: "From Date" cannot be later than "To Date".';
  }
  return null;
}

export function buildPcosQuerySearchParams(
  startDate: string,
  endDate: string,
  limit = 120,
  offset = 0
): URLSearchParams {
  const params = new URLSearchParams();
  params.set('limit', String(limit));
  params.set('offset', String(offset));
  if (startDate) params.set('startDate', startDate);
  if (endDate) params.set('endDate', endDate);
  return params;
}

export function computePreviewPcosViewData(
  previewLogs: PcosLogRecord[],
  startDate: string,
  endDate: string
) {
  const filtered = previewLogs
    .filter((row) => {
      if (startDate && row.log_date < startDate) return false;
      if (endDate && row.log_date > endDate) return false;
      return true;
    })
    .sort((a, b) => b.log_date.localeCompare(a.log_date));

  const chronological = [...filtered].sort((a, b) =>
    a.log_date.localeCompare(b.log_date)
  );
  const avg = (vals: Array<number | null>) => {
    const present = vals.filter((v): v is number => v !== null);
    if (present.length === 0) return null;
    return Math.round((present.reduce((s, v) => s + v, 0) / present.length) * 10) / 10;
  };

  const painVals = filtered.map((l) => l.pain_level);
  const fatigueVals = filtered.map((l) => l.fatigue_level);
  const acneVals = filtered.map((l) => l.acne_severity);
  const sleepVals = filtered.map((l) => l.sleep_hours);
  const cycleVals = filtered.map((l) => l.cycle_day);
  const moodVals = filtered.map((l) => l.mood_category);

  const buildDist = (vals: Array<number | null>, maxScale: 10 | 5) => {
    const counts = { 'None (0)': 0, Mild: 0, Moderate: 0, Severe: 0 };
    for (const v of vals) {
      if (v === null) continue;
      if (v === 0) counts['None (0)'] += 1;
      else if (maxScale === 10 ? v <= 3 : v <= 2) counts.Mild += 1;
      else if (maxScale === 10 ? v <= 6 : v === 3) counts.Moderate += 1;
      else counts.Severe += 1;
    }
    return (['None (0)', 'Mild', 'Moderate', 'Severe'] as const).map((band) => ({
      band,
      count: counts[band],
    }));
  };

  return {
    logs: filtered,
    summary: {
      totalRecords: filtered.length,
      dateRangeStart: chronological[0]?.log_date ?? null,
      dateRangeEnd: chronological[chronological.length - 1]?.log_date ?? null,
      avgPainLevel: avg(painVals),
      avgFatigueLevel: avg(fatigueVals),
      avgAcneSeverity: avg(acneVals),
      avgSleepHours: avg(sleepVals),
      latestCycleDay: filtered.find((l) => l.cycle_day !== null)?.cycle_day ?? null,
    },
    charts: {
      symptomFrequency: [
        {
          key: 'pain' as const,
          label: 'Pelvic/Body Pain',
          recordedCount: painVals.filter((v) => v !== null).length,
          activeSymptomCount: painVals.filter((v) => v !== null && v > 0).length,
          averageValue: avg(painVals),
          unit: '/10',
        },
        {
          key: 'fatigue' as const,
          label: 'Fatigue Level',
          recordedCount: fatigueVals.filter((v) => v !== null).length,
          activeSymptomCount: fatigueVals.filter((v) => v !== null && v > 0).length,
          averageValue: avg(fatigueVals),
          unit: '/10',
        },
        {
          key: 'acne' as const,
          label: 'Acne Severity',
          recordedCount: acneVals.filter((v) => v !== null).length,
          activeSymptomCount: acneVals.filter((v) => v !== null && v > 0).length,
          averageValue: avg(acneVals),
          unit: '/5',
        },
        {
          key: 'cycle_day' as const,
          label: 'Cycle Day Logged',
          recordedCount: cycleVals.filter((v) => v !== null).length,
          activeSymptomCount: cycleVals.filter((v) => v !== null).length,
          averageValue: avg(cycleVals),
          unit: 'day',
        },
        {
          key: 'sleep' as const,
          label: 'Sleep Duration',
          recordedCount: sleepVals.filter((v) => v !== null).length,
          activeSymptomCount: sleepVals.filter((v) => v !== null).length,
          averageValue: avg(sleepVals),
          unit: 'hrs',
        },
        {
          key: 'mood' as const,
          label: 'Mood Category',
          recordedCount: moodVals.filter((v) => v !== null).length,
          activeSymptomCount: moodVals.filter(
            (v) => v !== null && v !== 'calm' && v !== 'steady'
          ).length,
          averageValue: null,
          unit: 'entries',
        },
      ],
      painTrend: chronological.map((row) => ({
        date: row.log_date,
        pain_level: row.pain_level,
        fatigue_level: row.fatigue_level,
      })),
      cycleHistory: chronological.map((row) => ({
        date: row.log_date,
        cycle_day: row.cycle_day,
        pain_level: row.pain_level,
        mood_category: row.mood_category as PcosMoodCategory | null,
      })),
      severityDistribution: [
        {
          metric: 'pain' as const,
          metricLabel: 'Pain Intensity (0–10)',
          buckets: buildDist(painVals, 10),
        },
        {
          metric: 'fatigue' as const,
          metricLabel: 'Fatigue Intensity (0–10)',
          buckets: buildDist(fatigueVals, 10),
        },
        {
          metric: 'acne' as const,
          metricLabel: 'Acne Severity (0–5)',
          buckets: buildDist(acneVals, 5),
        },
      ],
    },
    pagination: {
      totalMatching: filtered.length,
      returnedCount: filtered.length,
      limit: 120,
      offset: 0,
      isTruncated: false,
    },
  };
}
