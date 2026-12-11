import type { DailyServiceUsage, SmartAlert, UsageRecord } from "@/lib/types";

export interface RegionSpendComparison {
  region: string;
  currentCost: number;
  previousCost: number;
  percentChange: number | null;
  shareOfCurrentCost: number;
}

export function aggregateByDayAndService(records: UsageRecord[]): DailyServiceUsage[] {
  const groups = new Map<string, DailyServiceUsage>();

  for (const record of records) {
    const key = `${record.date}\u0000${record.service}`;
    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, {
        date: record.date,
        service: record.service,
        requests: record.requests,
        errors: record.errors,
        p95_ms: record.p95_ms,
        cost_usd: record.cost_usd,
      });
      continue;
    }
    existing.requests += record.requests;
    existing.errors += record.errors;
    existing.p95_ms = Math.max(existing.p95_ms, record.p95_ms);
    existing.cost_usd += record.cost_usd;
  }

  return [...groups.values()].sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service));
}

export function findSmartAlerts(daily: DailyServiceUsage[]): SmartAlert[] {
  const byService = new Map<string, DailyServiceUsage[]>();
  for (const item of daily) {
    const rows = byService.get(item.service) ?? [];
    rows.push(item);
    byService.set(item.service, rows);
  }

  const alerts: SmartAlert[] = [];
  for (const [service, rows] of byService) {
    rows.sort((a, b) => a.date.localeCompare(b.date));
    for (let index = 1; index < rows.length; index += 1) {
      const previous = rows[index - 1];
      const current = rows[index];
      const previousErrorRate = previous.requests > 0 ? previous.errors / previous.requests : 0;
      const currentErrorRate = current.requests > 0 ? current.errors / current.requests : 0;

      const candidates: Array<{ metric: SmartAlert["metric"]; before: number; after: number }> = [
        { metric: "error rate", before: previousErrorRate, after: currentErrorRate },
        { metric: "p95 latency", before: previous.p95_ms, after: current.p95_ms },
      ];

      for (const candidate of candidates) {
        // A >200% rise means the new value is more than 3x its prior value.
        // Treat a zero baseline followed by a positive value as a new spike.
        const spike = candidate.before === 0
          ? candidate.after > 0
          : candidate.after > candidate.before * 3;
        if (spike) {
          alerts.push({
            service,
            date: current.date,
            comparisonDate: previous.date,
            metric: candidate.metric,
            previousValue: candidate.before,
            currentValue: candidate.after,
            percentIncrease: candidate.before === 0
              ? 100
              : ((candidate.after - candidate.before) / candidate.before) * 100,
          });
        }
      }

      // Also catch sustained degradation that grows over several days but
      // never crosses the single-day threshold (as in this fixture's search service).
      if (index >= 10) {
        const baseline = rows[index - 10];
        const baselineErrorRate = baseline.requests > 0 ? baseline.errors / baseline.requests : 0;
        const trendCandidates: Array<{ metric: SmartAlert["metric"]; before: number; after: number }> = [
          { metric: "error rate", before: baselineErrorRate, after: currentErrorRate },
          { metric: "p95 latency", before: baseline.p95_ms, after: current.p95_ms },
        ];
        for (const candidate of trendCandidates) {
          const spike = candidate.before > 0 && candidate.after > candidate.before * 3;
          if (!spike) continue;
          alerts.push({
            service,
            date: current.date,
            comparisonDate: baseline.date,
            metric: candidate.metric,
            previousValue: candidate.before,
            currentValue: candidate.after,
            percentIncrease: ((candidate.after - candidate.before) / candidate.before) * 100,
          });
        }
      }
    }
  }

  return alerts.sort((a, b) => b.date.localeCompare(a.date) || b.percentIncrease - a.percentIncrease);
}

export function compareRegionalSpend(
  records: UsageRecord[],
  currentStart: string,
  currentEnd: string,
  previousStart: string,
  previousEnd: string,
  service = "all",
  region = "all",
): RegionSpendComparison[] {
  const current = new Map<string, number>();
  const previous = new Map<string, number>();

  for (const record of records) {
    if (service !== "all" && record.service !== service) continue;
    if (region !== "all" && record.region !== region) continue;
    if (record.date >= currentStart && record.date <= currentEnd) {
      current.set(record.region, (current.get(record.region) ?? 0) + record.cost_usd);
    } else if (record.date >= previousStart && record.date <= previousEnd) {
      previous.set(record.region, (previous.get(record.region) ?? 0) + record.cost_usd);
    }
  }

  const totalCurrentCost = [...current.values()].reduce((sum, cost) => sum + cost, 0);
  return [...new Set([...current.keys(), ...previous.keys()])]
    .map((name) => {
      const currentCost = current.get(name) ?? 0;
      const previousCost = previous.get(name) ?? 0;
      return {
        region: name,
        currentCost,
        previousCost,
        percentChange: previousCost === 0 ? null : ((currentCost - previousCost) / previousCost) * 100,
        shareOfCurrentCost: totalCurrentCost > 0 ? currentCost / totalCurrentCost : 0,
      };
    })
    .sort((a, b) => b.currentCost - a.currentCost);
}
