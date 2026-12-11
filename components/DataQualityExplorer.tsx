"use client";

import { useMemo, useState } from "react";
import { inspectRawUsage, type RawUsageRecord } from "@/lib/dataQuality";
import type { UsageRecord } from "@/lib/types";

const count = new Intl.NumberFormat("en-US");
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
type DataView = "raw" | "cleaned";

function display(value: unknown): string {
  if (value === null) return "null";
  if (value === undefined) return "missing";
  if (typeof value === "number") return count.format(value);
  return String(value);
}

export default function DataQualityExplorer({
  rawRecords,
  cleanedRecords,
  rawLoading,
  rawError,
  expanded,
  onExpandedChange,
}: {
  rawRecords: RawUsageRecord[] | null;
  cleanedRecords: UsageRecord[];
  rawLoading: boolean;
  rawError: string;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
}) {
  const [view, setView] = useState<DataView>("raw");
  const [anomaliesOnly, setAnomaliesOnly] = useState(true);
  const [query, setQuery] = useState("");
  const inspection = useMemo(
    () => rawRecords ? inspectRawUsage(rawRecords, cleanedRecords.length) : null,
    [rawRecords, cleanedRecords.length],
  );

  const rawDisplayRows = useMemo(() => {
    const rows = inspection?.rows ?? [];
    const normalizedQuery = query.trim().toLowerCase();
    return rows.filter(({ raw, issues }) => {
      if (anomaliesOnly && issues.length === 0) return false;
      if (!normalizedQuery) return true;
      return [raw.date, raw.service, raw.region].some((value) => String(value ?? "").toLowerCase().includes(normalizedQuery));
    });
  }, [inspection, anomaliesOnly, query]);

  const cleanedDisplayRows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return cleanedRecords.filter((row) => !normalizedQuery
      || row.date.toLowerCase().includes(normalizedQuery)
      || row.service.toLowerCase().includes(normalizedQuery)
      || row.region.toLowerCase().includes(normalizedQuery));
  }, [cleanedRecords, query]);

  return (
    <section id="data-quality-explorer" className="mt-5 scroll-mt-[180px] overflow-hidden rounded-2xl border border-[#e8ece9] bg-white shadow-[0_3px_12px_rgba(24,46,37,0.025)]" aria-labelledby="data-quality-title">
      <div className="flex flex-col justify-between gap-4 border-b border-[#edf0ee] px-5 py-5 sm:flex-row sm:items-center sm:px-6">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#53846d]">Developer handoff</p>
          <h2 id="data-quality-title" className="mt-1 text-base font-semibold tracking-tight text-[#202c28]">Telemetry data hygiene</h2>
          <p className="mt-1 text-xs leading-5 text-[#89948f]">Inspect source anomalies and compare them with the API output. Raw rows never feed dashboard KPIs.</p>
        </div>
        <button type="button" aria-expanded={expanded} aria-controls="data-quality-content" onClick={() => onExpandedChange(!expanded)} className="h-10 shrink-0 rounded-xl border border-[#dfe7e2] bg-[#f8faf8] px-3 text-xs font-semibold text-[#35634c] transition hover:bg-[#edf5ef]">
          {expanded ? "Hide data review" : "Open data review"}
        </button>
      </div>

      {expanded && (
        <div id="data-quality-content" className="p-5 sm:p-6">
          {inspection && (
            <div className="mb-5 grid grid-cols-2 gap-2 xl:grid-cols-5">
              {[
                ["Raw rows", count.format(inspection.summary.rawRows), "neutral"],
                ["Cleaned rows", count.format(inspection.summary.cleanedRows), "green"],
                ["Rows dropped", count.format(inspection.summary.droppedRows), "amber"],
                ["Null p95 values", count.format(inspection.summary.nullP95Rows), "amber"],
                ["Negative costs", count.format(inspection.summary.negativeCostRows), "red"],
              ].map(([label, value, tone]) => (
                <div key={label} className="rounded-xl border border-[#edf0ee] bg-[#fbfcfb] px-3 py-3">
                  <p className="text-[10px] font-medium text-[#89948f]">{label}</p>
                  <p className={`mt-1 text-lg font-semibold tabular-nums ${tone === "red" ? "text-[#b64d40]" : tone === "amber" ? "text-[#9b6c1b]" : tone === "green" ? "text-[#247a5d]" : "text-[#27332e]"}`}>{value}</p>
                </div>
              ))}
            </div>
          )}

          <div className="mb-4 flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
            <div className="inline-flex w-fit rounded-xl border border-[#e1e7e3] bg-[#f7f9f7] p-1" role="tablist" aria-label="Choose raw or cleaned telemetry">
              {(["raw", "cleaned"] as const).map((option) => (
                <button key={option} type="button" role="tab" aria-selected={view === option} onClick={() => setView(option)} className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${view === option ? "bg-white text-[#235b43] shadow-sm" : "text-[#83908a] hover:text-[#405149]"}`}>
                  {option === "raw" ? `Raw source${inspection ? ` · ${count.format(inspection.summary.rawRows)}` : ""}` : `Cleaned API${count.format(cleanedRecords.length)}`}
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              {view === "raw" && (
                <label className="inline-flex items-center gap-2 text-xs text-[#73807d]">
                  <input type="checkbox" checked={anomaliesOnly} onChange={(event) => setAnomaliesOnly(event.target.checked)} className="h-4 w-4 rounded border-[#cbd5ce] accent-[#17694f]" />
                  Anomalies only
                </label>
              )}
              <label className="sr-only" htmlFor="quality-search">Filter by date, service, or region</label>
              <input id="quality-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter date, service, region" className="h-9 rounded-lg border border-[#e1e7e3] bg-white px-3 text-xs outline-none focus:border-[#83ad98]" />
            </div>
          </div>

          {view === "raw" && rawLoading ? (
            <div className="flex h-48 items-center justify-center text-sm text-[#89948f]">Loading protected source rows…</div>
          ) : view === "raw" && rawError ? (
            <p role="alert" className="rounded-xl border border-[#f3c9c1] bg-[#fff4f1] p-4 text-sm text-[#80382e]">{rawError}</p>
          ) : (
            <div className="max-h-[470px] overflow-auto rounded-xl border border-[#edf0ee]">
              <table className="w-full min-w-[930px] border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 bg-[#f7f9f7] text-[10px] font-semibold uppercase tracking-[0.1em] text-[#89948f] shadow-[0_1px_0_#e8ece9]">
                  <tr>
                    {view === "raw" && <th scope="col" className="px-3 py-3">Row</th>}
                    <th scope="col" className="px-3 py-3">Date</th>
                    <th scope="col" className="px-3 py-3">Service</th>
                    <th scope="col" className="px-3 py-3">Region</th>
                    <th scope="col" className="px-3 py-3 text-right">Requests</th>
                    <th scope="col" className="px-3 py-3 text-right">Errors</th>
                    <th scope="col" className="px-3 py-3 text-right">p95 ms</th>
                    <th scope="col" className="px-3 py-3 text-right">Cost</th>
                    {view === "raw" && <th scope="col" className="px-3 py-3">Finding / cleanup action</th>}
                  </tr>
                </thead>
                <tbody>
                  {view === "raw" ? rawDisplayRows.map(({ index, raw, issues, action }) => (
                    <tr key={`${String(raw.date)}:${String(raw.service)}:${index}`} className={`border-b border-[#f0f3f1] align-top last:border-0 ${issues.length ? "bg-[#fffdfa]" : ""}`}>
                      <td className="whitespace-nowrap px-3 py-3 tabular-nums text-[#89948f]">{index}</td>
                      <td className="whitespace-nowrap px-3 py-3 tabular-nums text-[#52615a]">{display(raw.date)}</td>
                      <td className={`whitespace-nowrap px-3 py-3 font-medium ${typeof raw.service === "string" && raw.service !== raw.service.toLowerCase() ? "text-[#9b6c1b]" : "text-[#35413c]"}`}>{display(raw.service)}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-[#52615a]">{display(raw.region)}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-[#52615a]">{display(raw.requests)}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-[#52615a]">{display(raw.errors)}</td>
                      <td className={`whitespace-nowrap px-3 py-3 text-right tabular-nums ${raw.p95_ms === null || raw.p95_ms === undefined ? "font-semibold text-[#9b6c1b]" : "text-[#52615a]"}`}>{display(raw.p95_ms)}</td>
                      <td className={`whitespace-nowrap px-3 py-3 text-right tabular-nums ${typeof raw.cost_usd === "number" && raw.cost_usd < 0 ? "font-semibold text-[#b64d40]" : "text-[#52615a]"}`}>{typeof raw.cost_usd === "number" ? dollars.format(raw.cost_usd) : display(raw.cost_usd)}</td>
                      <td className="max-w-[310px] px-3 py-3">
                        {issues.length ? <div className="space-y-1"><p className="font-semibold text-[#8d5f20]">{issues.join(" · ")}</p><p className="leading-4 text-[#78847f]">{action}</p></div> : <span className="text-[#89948f]">No cleanup needed</span>}
                      </td>
                    </tr>
                  )) : cleanedDisplayRows.map((row, index) => (
                    <tr key={`${row.date}:${row.service}:${index}`} className="border-b border-[#f0f3f1] last:border-0">
                      <td className="whitespace-nowrap px-3 py-3 tabular-nums text-[#52615a]">{row.date}</td>
                      <td className="whitespace-nowrap px-3 py-3 font-medium text-[#35413c]">{row.service}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-[#52615a]">{row.region}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-[#52615a]">{count.format(row.requests)}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-[#52615a]">{count.format(row.errors)}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-[#52615a]">{count.format(row.p95_ms)}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-[#247a5d]">{dollars.format(row.cost_usd)}</td>
                    </tr>
                  ))}
                  {((view === "raw" && rawDisplayRows.length === 0 && !rawLoading && !rawError) || (view === "cleaned" && cleanedDisplayRows.length === 0)) && (
                    <tr><td colSpan={view === "raw" ? 9 : 7} className="px-3 py-10 text-center text-sm text-[#89948f]">No rows match this view and filter.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          <p className="mt-3 text-[10px] leading-4 text-[#98a19d]">Source anomalies are preserved here for engineering follow-up. Service/date collisions are marked for owner review; the cleanup rule does not guess a replacement service name.</p>
        </div>
      )}
    </section>
  );
}
