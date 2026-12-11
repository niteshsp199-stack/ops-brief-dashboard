export interface UsageRecord {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95_ms: number;
  cost_usd: number;
}

export interface DailyServiceUsage {
  date: string;
  service: string;
  requests: number;
  errors: number;
  p95_ms: number;
  cost_usd: number;
}

export interface SmartAlert {
  service: string;
  date: string;
  comparisonDate: string;
  metric: "error rate" | "p95 latency";
  previousValue: number;
  currentValue: number;
  percentIncrease: number;
}
