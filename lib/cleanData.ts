import type { UsageRecord } from "@/lib/types";

type RawUsageRecord = Partial<Record<keyof UsageRecord, unknown>> & {
  date?: unknown;
  service?: unknown;
};

function finiteNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** Normalize the local fixture and keep the first row for each date/service. */
export function cleanData(input: unknown): UsageRecord[] {
  if (!Array.isArray(input)) {
    throw new TypeError("Usage data must be an array.");
  }

  const seen = new Set<string>();
  const cleaned: UsageRecord[] = [];

  for (const value of input as RawUsageRecord[]) {
    if (typeof value?.date !== "string" || typeof value?.service !== "string") {
      continue;
    }

    const service = value.service.trim().toLowerCase();
    const date = value.date.trim();
    if (!service || !date) continue;

    const key = `${date}\u0000${service}`;
    if (seen.has(key)) continue;
    seen.add(key);

    cleaned.push({
      date,
      service,
      region: typeof value.region === "string" ? value.region : "unknown",
      requests: Math.max(0, finiteNumber(value.requests)),
      errors: Math.max(0, finiteNumber(value.errors)),
      p95_ms: Math.max(0, finiteNumber(value.p95_ms)),
      cost_usd: Math.max(0, finiteNumber(value.cost_usd)),
    });
  }

  return cleaned.sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service));
}
