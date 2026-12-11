import { describe, expect, it } from "vitest";
import { cleanData } from "@/lib/cleanData";
import { compareRegionalSpend } from "@/lib/dashboardMetrics";

describe("cleanData", () => {
  it("removes duplicate date/service records after normalizing service names", () => {
    const rows = cleanData([
      { date: "2026-10-12", service: "Payments-API", requests: 10 },
      { date: "2026-10-12", service: "payments-api", requests: 99 },
    ]);

    expect(rows).toHaveLength(1);
    expect(rows[0].service).toBe("payments-api");
    expect(rows[0].requests).toBe(10);
  });

  it("lowercases service names and defaults null p95 latency to zero", () => {
    const [row] = cleanData([
      { date: "2026-10-05", service: "Media-Resize", p95_ms: null },
    ]);

    expect(row.service).toBe("media-resize");
    expect(row.p95_ms).toBe(0);
  });

  it("clamps negative cost to zero", () => {
    const [row] = cleanData([
      { date: "2026-10-05", service: "media-resize", cost_usd: -130.28 },
    ]);

    expect(row.cost_usd).toBe(0);
  });

  it("compares regional spend across equal periods", () => {
    const records = cleanData([
      { date: "2026-10-01", service: "auth-api", region: "ap-south-1", cost_usd: 80 },
      { date: "2026-10-01", service: "search", region: "eu-west-1", cost_usd: 100 },
      { date: "2026-10-02", service: "auth-api", region: "ap-south-1", cost_usd: 100 },
      { date: "2026-10-02", service: "search", region: "eu-west-1", cost_usd: 50 },
    ]);
    const result = compareRegionalSpend(records, "2026-10-02", "2026-10-02", "2026-10-01", "2026-10-01");

    expect(result[0]).toMatchObject({ region: "ap-south-1", currentCost: 100, previousCost: 80, percentChange: 25 });
    expect(result[1]).toMatchObject({ region: "eu-west-1", currentCost: 50, previousCost: 100, percentChange: -50 });
  });
});
