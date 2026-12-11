export interface RawUsageRecord {
  date?: unknown;
  service?: unknown;
  region?: unknown;
  requests?: unknown;
  errors?: unknown;
  p95_ms?: unknown;
  cost_usd?: unknown;
  [key: string]: unknown;
}

export interface QualityRecord {
  index: number;
  raw: RawUsageRecord;
  issues: string[];
  action: string;
}

export interface DataQualitySummary {
  rawRows: number;
  cleanedRows: number;
  droppedRows: number;
  duplicateGroups: number;
  mixedCaseRows: number;
  nullP95Rows: number;
  negativeCostRows: number;
}

function normalizedKey(row: RawUsageRecord): string | null {
  if (typeof row.date !== "string" || typeof row.service !== "string") return null;
  return `${row.date.trim()}\u0000${row.service.trim().toLowerCase()}`;
}

function sameRawRecord(left: RawUsageRecord, right: RawUsageRecord): boolean {
  const leftKeys = Object.keys(left).sort();
  const rightKeys = Object.keys(right).sort();
  if (leftKeys.length !== rightKeys.length || leftKeys.some((key, i) => key !== rightKeys[i])) return false;
  return leftKeys.every((key) => Object.is(left[key], right[key]));
}

export function inspectRawUsage(rawRows: RawUsageRecord[], cleanedRows: number) {
  const groups = new Map<string, number[]>();
  rawRows.forEach((row, index) => {
    const key = normalizedKey(row);
    if (!key) return;
    const group = groups.get(key) ?? [];
    group.push(index);
    groups.set(key, group);
  });

  const duplicatedIndices = new Map<number, string>();
  let duplicateGroups = 0;
  let droppedRows = 0;
  for (const indices of groups.values()) {
    if (indices.length < 2) continue;
    duplicateGroups += 1;
    droppedRows += indices.length - 1;
    const first = rawRows[indices[0]];
    for (const index of indices.slice(1)) {
      duplicatedIndices.set(index, sameRawRecord(first, rawRows[index])
        ? "Exact duplicate for this date and service"
        : "Service/date collision after case normalization");
    }
  }

  const rows: QualityRecord[] = rawRows.map((raw, index) => {
    const issues: string[] = [];
    if (typeof raw.service === "string" && raw.service !== raw.service.trim().toLowerCase()) {
      issues.push("Service casing normalized");
    }
    const duplicateIssue = duplicatedIndices.get(index);
    if (duplicateIssue) issues.push(duplicateIssue);
    if (raw.p95_ms === null || raw.p95_ms === undefined) issues.push("Null p95 latency defaults to 0 ms");
    if (typeof raw.cost_usd === "number" && raw.cost_usd < 0) issues.push("Negative cost clamped to $0");

    let action = "Kept; values unchanged";
    if (duplicateIssue) action = "Dropped by date + normalized service deduplication";
    else if (issues.length) action = "Kept; listed values normalized";
    return { index: index + 1, raw, issues, action };
  });

  const summary: DataQualitySummary = {
    rawRows: rawRows.length,
    cleanedRows,
    droppedRows,
    duplicateGroups,
    mixedCaseRows: rawRows.filter((row) => typeof row.service === "string" && row.service !== row.service.trim().toLowerCase()).length,
    nullP95Rows: rawRows.filter((row) => row.p95_ms === null || row.p95_ms === undefined).length,
    negativeCostRows: rawRows.filter((row) => typeof row.cost_usd === "number" && row.cost_usd < 0).length,
  };

  return { summary, rows };
}
