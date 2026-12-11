"use client";

import { useEffect, useMemo, useState } from "react";
import AlertBanner from "@/components/AlertBanner";
import DataQualityExplorer from "@/components/DataQualityExplorer";
import ErrorTrendChart from "@/components/ErrorTrendChart";
import KpiCard from "@/components/KpiCard";
import OperationsAnalytics from "@/components/OperationsAnalytics";
import ServiceOutcomeChart from "@/components/ServiceOutcomeChart";
import { inspectRawUsage, type RawUsageRecord } from "@/lib/dataQuality";
import { aggregateByDayAndService, compareRegionalSpend, findSmartAlerts } from "@/lib/dashboardMetrics";
import type { SmartAlert, UsageRecord } from "@/lib/types";

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const number = new Intl.NumberFormat("en-US");
const ranges = [
  { days: 7, label: "1 week" },
  { days: 14, label: "2 weeks" },
  { days: 21, label: "3 weeks" },
  { days: 30, label: "30 days" },
] as const;

type BriefTab = "reliability" | "pipeline" | "finops" | "team";
type ChartPoint = { date: string; errors: number; previousErrors?: number };

function shiftDate(date: string, amount: number): string {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + amount);
  return result.toISOString().slice(0, 10);
}

function percentChange(current: number, previous: number): string {
  if (previous === 0) return current === 0 ? "No change" : "New activity";
  const percent = Math.round(((current - previous) / previous) * 100);
  return `${percent > 0 ? "+" : ""}${percent}%`;
}

function Delta({ current, previous, suffix = "" }: { current: number; previous: number; suffix?: string }) {
  const delta = previous === 0 ? current === 0 ? 0 : 1 : (current - previous) / previous;
  const positiveIsGood = false;
  const tone = delta === 0
    ? "text-[#7c8883]"
    : (delta > 0) === positiveIsGood ? "text-[#247a5d]" : "text-[#b64d40]";
  return <span className={`text-xs font-semibold ${tone}`}>{percentChange(current, previous)}{suffix}</span>;
}

function InsightRow({
  eyebrow,
  title,
  detail,
  tone = "neutral",
}: {
  eyebrow: string;
  title: string;
  detail: string;
  tone?: "red" | "amber" | "green" | "neutral";
}) {
  const dots = {
    red: "bg-[#d65d4d]",
    amber: "bg-[#d69a36]",
    green: "bg-[#328569]",
    neutral: "bg-[#95a09b]",
  };
  return (
    <article className="border-b border-[#edf0ee] py-4 last:border-0 last:pb-0">
      <div className="mb-2 flex items-center gap-2">
        <span className={`h-1.5 w-1.5 rounded-full ${dots[tone]}`} />
        <span className="text-[10px] font-semibold uppercase tracking-[0.13em] text-[#929c98]">{eyebrow}</span>
      </div>
      <p className="text-sm font-semibold leading-5 text-[#27332e]">{title}</p>
      <p className="mt-1 text-xs leading-[1.45rem] text-[#78847f]">{detail}</p>
    </article>
  );
}

export default function Dashboard({ adminEmail, onLogout }: { adminEmail: string; onLogout: () => void }) {
  const [records, setRecords] = useState<UsageRecord[]>([]);
  const [rawRecords, setRawRecords] = useState<RawUsageRecord[] | null>(null);
  const [rawLoading, setRawLoading] = useState(true);
  const [rawError, setRawError] = useState("");
  const [selectedService, setSelectedService] = useState("all");
  const [selectedRegion, setSelectedRegion] = useState("all");
  const [rangeDays, setRangeDays] = useState<number>(7);
  const [activeTab, setActiveTab] = useState<BriefTab>("reliability");
  const [dataReviewExpanded, setDataReviewExpanded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/usage")
      .then(async (response) => {
        if (response.status === 401) throw new Error("Your session has expired. Please sign in again.");
        if (!response.ok) throw new Error("Usage data could not be loaded.");
        return response.json() as Promise<UsageRecord[]>;
      })
      .then((data) => { if (active) setRecords(data); })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Something went wrong.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/usage?view=raw")
      .then(async (response) => {
        if (response.status === 401) throw new Error("Your session has expired. Please sign in again.");
        if (!response.ok) throw new Error("Raw source rows could not be loaded.");
        return response.json() as Promise<RawUsageRecord[]>;
      })
      .then((data) => { if (active) setRawRecords(data); })
      .catch((cause: unknown) => {
        if (active) setRawError(cause instanceof Error ? cause.message : "Raw source rows could not be loaded.");
      })
      .finally(() => { if (active) setRawLoading(false); });
    return () => { active = false; };
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setLoggingOut(false);
      onLogout();
    }
  }

  function openDataReview() {
    setDataReviewExpanded(true);
    window.setTimeout(() => document.getElementById("data-quality-explorer")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  }

  const services = useMemo(() => [...new Set(records.map((row) => row.service))].sort(), [records]);
  const regions = useMemo(() => [...new Set(records.map((row) => row.region))].sort(), [records]);
  const scopedRecords = useMemo(
    () => records.filter((row) =>
      (selectedService === "all" || row.service === selectedService)
      && (selectedRegion === "all" || row.region === selectedRegion),
    ),
    [records, selectedService, selectedRegion],
  );
  const daily = useMemo(() => aggregateByDayAndService(scopedRecords), [scopedRecords]);
  const latestDate = daily.at(-1)?.date;
  const earliestDate = daily[0]?.date;
  const scoped = useMemo(
    () => daily.filter((row) => selectedService === "all" || row.service === selectedService),
    [daily, selectedService],
  );
  const currentStart = latestDate ? shiftDate(latestDate, -(rangeDays - 1)) : "";
  const previousEnd = currentStart ? shiftDate(currentStart, -1) : "";
  const previousStart = previousEnd ? shiftDate(previousEnd, -(rangeDays - 1)) : "";
  const periodLabel = ranges.find((range) => range.days === rangeDays)?.label ?? "1 week";
  const currentRows = scoped.filter((row) => row.date >= currentStart && row.date <= (latestDate ?? ""));
  const previousRows = scoped.filter((row) => row.date >= previousStart && row.date <= previousEnd);
  const currentDates = [...new Set(currentRows.map((row) => row.date))].sort();
  const previousDates = [...new Set(previousRows.map((row) => row.date))].sort();
  const hasPreviousComparison = previousStart >= (earliestDate ?? "") && previousDates.length === rangeDays;

  const todayRows = scoped.filter((row) => row.date === latestDate);
  const worstToday = [...todayRows].sort((a, b) => b.errors - a.errors)[0];
  const totalErrorsToday = todayRows.reduce((sum, row) => sum + row.errors, 0);
  const totalRequestsToday = todayRows.reduce((sum, row) => sum + row.requests, 0);
  const successfulRequestsToday = Math.max(0, totalRequestsToday - totalErrorsToday);
  const successRateToday = totalRequestsToday > 0 ? (successfulRequestsToday / totalRequestsToday) * 100 : 0;
  const currentErrors = currentRows.reduce((sum, row) => sum + row.errors, 0);
  const previousErrors = previousRows.reduce((sum, row) => sum + row.errors, 0);
  const currentCost = currentRows.reduce((sum, row) => sum + row.cost_usd, 0);
  const previousCost = previousRows.reduce((sum, row) => sum + row.cost_usd, 0);
  const regionSpendComparison = useMemo(
    () => compareRegionalSpend(records, currentStart, latestDate ?? "", previousStart, previousEnd, selectedService, selectedRegion),
    [records, currentStart, latestDate, previousStart, previousEnd, selectedService, selectedRegion],
  );

  const currentTotalsByDate = new Map<string, number>();
  const previousTotalsByDate = new Map<string, number>();
  for (const row of currentRows) currentTotalsByDate.set(row.date, (currentTotalsByDate.get(row.date) ?? 0) + row.errors);
  for (const row of previousRows) previousTotalsByDate.set(row.date, (previousTotalsByDate.get(row.date) ?? 0) + row.errors);
  const chartData: ChartPoint[] = currentDates.map((date, index) => ({
    date,
    errors: currentTotalsByDate.get(date) ?? 0,
    ...(hasPreviousComparison ? { previousErrors: previousTotalsByDate.get(previousDates[index]) ?? 0 } : {}),
  }));
  const serviceOutcomeTotals = new Map<string, { successes: number; errors: number }>();
  for (const row of records) {
    if (row.region !== selectedRegion && selectedRegion !== "all") continue;
    if (row.date < currentStart || row.date > (latestDate ?? "")) continue;
    const totals = serviceOutcomeTotals.get(row.service) ?? { successes: 0, errors: 0 };
    totals.errors += row.errors;
    totals.successes += Math.max(0, row.requests - row.errors);
    serviceOutcomeTotals.set(row.service, totals);
  }
  const serviceOutcomeData = [...serviceOutcomeTotals.entries()]
    .map(([service, totals]) => ({ service, ...totals }))
    .sort((a, b) => b.errors - a.errors);

  const activeAlerts = useMemo(() => {
    const matches = findSmartAlerts(daily).filter((alert) =>
      (selectedService === "all" || alert.service === selectedService)
      && alert.date >= currentStart
      && alert.date <= (latestDate ?? ""),
    );
    const newestByServiceAndMetric = new Map<string, SmartAlert>();
    for (const alert of matches) {
      const key = `${alert.service}:${alert.metric}`;
      if (!newestByServiceAndMetric.has(key)) newestByServiceAndMetric.set(key, alert);
    }
    return [...newestByServiceAndMetric.values()];
  }, [daily, selectedService, currentStart, latestDate]);

  const serviceRankings = useMemo(() => {
    const byService = new Map<string, { errors: number; cost: number; requests: number }>();
    for (const row of currentRows) {
      const total = byService.get(row.service) ?? { errors: 0, cost: 0, requests: 0 };
      total.errors += row.errors;
      total.cost += row.cost_usd;
      total.requests += row.requests;
      byService.set(row.service, total);
    }
    return [...byService.entries()].map(([service, totals]) => ({ service, ...totals }));
  }, [currentRows]);

  const topErrorService = [...serviceRankings].sort((a, b) => b.errors - a.errors)[0];
  const topCostService = [...serviceRankings].sort((a, b) => b.cost - a.cost)[0];
  const topUnitCostService = [...serviceRankings].sort((a, b) => (b.cost / Math.max(b.requests, 1)) - (a.cost / Math.max(a.requests, 1)))[0];
  const topRegionSpend = regionSpendComparison[0];
  const newestAlert = activeAlerts[0];
  const qualityInspection = useMemo(() => rawRecords ? inspectRawUsage(rawRecords, records.length) : null, [rawRecords, records.length]);
  const qualitySummary = qualityInspection?.summary ?? null;
  const caseCollision = qualityInspection?.rows.find((row) => row.issues.some((issue) => issue.includes("collision")));
  const decisionText = newestAlert
    ? `Start with ${newestAlert.service}: its ${newestAlert.metric} has moved ${Math.round(newestAlert.percentIncrease)}% versus ${newestAlert.comparisonDate}. Check the latest deploy and upstream dependencies.`
    : hasPreviousComparison && currentErrors > previousErrors
      ? `Errors rose ${percentChange(currentErrors, previousErrors)} over the previous ${periodLabel}. Review the services with the highest error volume before making capacity changes.`
      : hasPreviousComparison && currentCost > previousCost
        ? `Error volume is steady, while spend moved ${percentChange(currentCost, previousCost)}. Review ${topRegionSpend?.region ?? "the highest-cost region"} and its ${topRegionSpend ? Math.round(topRegionSpend.shareOfCurrentCost * 100) : 0}% share before changing capacity.`
        : "No high-confidence service spike in this window. Keep the current plan and review the period comparison before changing capacity.";

  if (loading) {
    return <main className="mx-auto max-w-7xl px-5 py-20 text-sm text-[#73807d]">Loading operations data…</main>;
  }

  if (error) {
    return <main className="mx-auto max-w-7xl px-5 py-20"><p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error} Refresh the page or sign in again.</p></main>;
  }

  return (
    <main className="mx-auto min-h-screen max-w-[1500px] px-5 pb-10 pt-6 sm:px-8 sm:pt-8">
      <header className="sticky top-0 z-40 -mx-5 mb-5 flex flex-col justify-between gap-5 border-b border-[#e5ebe7] bg-[#f7f9f7]/95 px-5 py-3 shadow-[0_4px_12px_rgba(24,46,37,0.035)] backdrop-blur sm:-mx-8 sm:px-8 sm:py-4 xl:flex-row xl:items-end">
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#dfeae3] bg-white px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#467a63]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#28a475]" /> Operations · Daily brief
          </div>
          <h1 className="text-3xl font-semibold tracking-[-0.055em] text-[#17211f] sm:text-[2.45rem]">Good morning.</h1>
          <p className="mt-2 text-sm text-[#73807d]">Your service health at a glance<span className="mx-2 text-[#c0c8c4]">/</span>Latest data · {latestDate}</p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end xl:gap-4">
          <fieldset className="min-w-0">
            <legend className="mb-2 text-[11px] font-medium text-[#73807d]">Time range</legend>
            <div className="inline-flex max-w-full rounded-xl border border-[#e1e7e3] bg-white p-1" aria-label="Select time range">
              {ranges.map((range) => (
                <button
                  key={range.days}
                  type="button"
                  aria-pressed={rangeDays === range.days}
                  onClick={() => setRangeDays(range.days)}
                  className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium transition ${rangeDays === range.days ? "bg-[#17694f] text-white shadow-sm" : "text-[#73807d] hover:bg-[#f2f6f3] hover:text-[#26332e]"}`}
                >{range.label}</button>
              ))}
            </div>
          </fieldset>
          <label className="flex flex-col gap-2 text-[11px] font-medium text-[#73807d] sm:min-w-[170px]">
            Service
            <select
              value={selectedService}
              onChange={(event) => setSelectedService(event.target.value)}
              className="h-[42px] rounded-xl border border-[#e1e7e3] bg-white px-3 text-sm font-medium text-[#25312d] outline-none transition focus:border-[#83ad98] focus:ring-4 focus:ring-[#e6f2eb]"
            >
              <option value="all">All services</option>
              {services.map((service) => <option key={service} value={service}>{service}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-2 text-[11px] font-medium text-[#73807d] sm:min-w-[155px]">
            Region
            <select
              value={selectedRegion}
              onChange={(event) => setSelectedRegion(event.target.value)}
              className="h-[42px] rounded-xl border border-[#e1e7e3] bg-white px-3 text-sm font-medium text-[#25312d] outline-none transition focus:border-[#83ad98] focus:ring-4 focus:ring-[#e6f2eb]"
            >
              <option value="all">All regions</option>
              {regions.map((region) => <option key={region} value={region}>{region}</option>)}
            </select>
          </label>
          <div className="flex items-center gap-2 self-end pl-1 sm:pb-2">
            <span className="hidden max-w-[145px] truncate text-xs text-[#73807d] sm:inline" title={adminEmail}>{adminEmail}</span>
            <button type="button" onClick={handleLogout} disabled={loggingOut} className="rounded-lg px-2 py-2 text-xs font-semibold text-[#65726c] transition hover:bg-white hover:text-[#a44338] disabled:opacity-60">
              {loggingOut ? "Signing out…" : "Log out"}
            </button>
          </div>
        </div>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2.8fr)_minmax(300px,0.95fr)]">
        <div className="min-w-0">
          <section aria-label="Key performance indicators" className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Worst service today"
              value={worstToday?.service ?? "No data"}
              detail={worstToday ? `${number.format(worstToday.errors)} errors · ${latestDate}` : "No service data for the latest date"}
              accent="red"
              icon="↗"
            />
            <KpiCard
              label="Total errors today"
              value={number.format(totalErrorsToday)}
              detail={`Latest data day · ${latestDate}`}
              badge={hasPreviousComparison ? `Prev ${rangeDays}d: ${number.format(previousErrors)}` : `${number.format(currentErrors)} errors · ${periodLabel}`}
              accent="blue"
              icon="⌁"
            />
            <KpiCard
              label="Successful requests today"
              value={new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(successfulRequestsToday)}
              detail={`${successRateToday.toFixed(2)}% success rate · ${number.format(totalRequestsToday)} requests`}
              accent="green"
              icon="✓"
            />
            <KpiCard
              label={`Spend · ${periodLabel}`}
              value={currency.format(currentCost)}
              detail={`${currentStart} to ${latestDate}`}
              accent="green"
              icon="$"
            />
          </section>

          <section className="mb-5 rounded-2xl border border-[#e8ece9] bg-white px-5 py-4 shadow-[0_3px_12px_rgba(24,46,37,0.025)] sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-[#89948f]">Period comparison</p>
                <p className="mt-1 text-xs text-[#73807d]">{currentStart}–{latestDate} vs {previousStart}–{previousEnd}</p>
              </div>
              {hasPreviousComparison ? (
                <div className="flex gap-6">
                  <div><p className="text-[10px] text-[#89948f]">Errors</p><Delta current={currentErrors} previous={previousErrors} /><span className="ml-1 text-[10px] text-[#89948f]">vs {number.format(previousErrors)}</span></div>
                  <div><p className="text-[10px] text-[#89948f]">Spend</p><Delta current={currentCost} previous={previousCost} /><span className="ml-1 text-[10px] text-[#89948f]">vs {currency.format(previousCost)}</span></div>
                </div>
              ) : (
                <p className="text-xs text-[#89948f]">Not enough earlier data for a full comparison.</p>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-[#e8ece9] bg-white p-5 shadow-[0_3px_12px_rgba(24,46,37,0.025)] sm:p-6" aria-labelledby="chart-title">
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div>
                <h2 id="chart-title" className="text-base font-semibold tracking-tight text-[#202c28]">Error volume</h2>
                <p className="mt-1 text-xs text-[#89948f]">Daily errors · {periodLabel} ending {latestDate}</p>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-[#73807d]">
                <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#198365]" />Selected period</span>
                {hasPreviousComparison && <span className="flex items-center gap-2"><span className="h-0 w-4 border-t-2 border-dashed border-[#aab5af]" />Previous period</span>}
              </div>
            </div>
            {chartData.length ? <ErrorTrendChart data={chartData} showPrevious={hasPreviousComparison} /> : <div className="flex h-[300px] items-center justify-center text-sm text-[#89948f]">No chart data for this service.</div>}
          </section>
          <ServiceOutcomeChart
            data={serviceOutcomeData}
            periodLabel={periodLabel}
            regionLabel={selectedRegion === "all" ? "all regions" : selectedRegion}
          />
          <OperationsAnalytics
            records={records}
            startDate={currentStart}
            endDate={latestDate ?? ""}
            rangeLabel={periodLabel}
            selectedService={selectedService}
            selectedRegion={selectedRegion}
            onSelectService={setSelectedService}
          />
          <DataQualityExplorer
            rawRecords={rawRecords}
            cleanedRecords={records}
            rawLoading={rawLoading}
            rawError={rawError}
            expanded={dataReviewExpanded}
            onExpandedChange={setDataReviewExpanded}
          />
          <p className="mt-3 px-1 text-[10px] leading-5 text-[#929c98]">Source: local service usage data · Alerts trigger on a greater than 200% change day over day or across a sustained 10-day trend.</p>
        </div>

        <aside className="overflow-hidden rounded-2xl border border-[#e8ece9] bg-white shadow-[0_3px_12px_rgba(24,46,37,0.025)] lg:sticky lg:top-[150px] lg:flex lg:max-h-[calc(100vh-10rem)] lg:flex-col" aria-label="Operations briefing">
          <div className="border-b border-[#edf0ee] px-5 pb-4 pt-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#53846d]">Your briefing</p>
                <h2 className="mt-1 text-lg font-semibold tracking-[-0.03em] text-[#202c28]">Where to focus</h2>
              </div>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f1f5f2] text-sm text-[#54806a]">✳</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-[#f4f7f4] p-1" role="tablist" aria-label="Decision review areas">
              {([
                ["reliability", "Reliability", activeAlerts.length],
                ["pipeline", "Data hygiene", qualitySummary?.droppedRows ?? null],
                ["finops", "FinOps", null],
                ["team", "Team response", null],
              ] as const).map(([tab, label, count]) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab}
                  title={tab === "reliability" ? "Reliability & Performance Fixes" : tab === "pipeline" ? "Telemetry & FinOps Data Pipeline Hygiene" : tab === "finops" ? "Cost Efficiency & Capacity Scaling (FinOps)" : "Organizational & Alerting Practices"}
                  onClick={() => setActiveTab(tab)}
                  className={`flex min-h-9 items-center justify-center gap-1 rounded-lg px-2 text-[10px] font-semibold transition ${activeTab === tab ? "bg-white text-[#235b43] shadow-sm" : "text-[#83908a] hover:text-[#405149]"}`}
                >
                  {label}{count ? <span className={`flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] ${activeTab === tab ? "bg-[#fff0ed] text-[#b64d40]" : "bg-[#e9eeea] text-[#73807d]"}`}>{count}</span> : null}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[610px] min-h-[360px] overflow-y-auto px-5 pb-5 pt-1 lg:min-h-0 lg:max-h-none lg:flex-1" role="tabpanel">
            {activeTab === "reliability" && (
              <div>
                <p className="pb-1 pt-4 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#53846d]">Reliability & performance fixes</p>
                <div className="my-2 rounded-xl border border-[#e6ede8] bg-[#f7faf7] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-[#60816e]">Recommended next step</p>
                  <p className="mt-2 text-xs leading-5 text-[#36443d]">{decisionText}</p>
                </div>
                {activeAlerts.length ? (
                  <>
                    <p className="pb-1 pt-2 text-xs leading-5 text-[#73807d]">{activeAlerts.length} signal{activeAlerts.length === 1 ? "" : "s"} in this window. Start with the newest.</p>
                    {activeAlerts.map((alert) => <div key={`${alert.service}:${alert.metric}`}><AlertBanner alert={alert} compact /></div>)}
                  </>
                ) : <InsightRow eyebrow="Alert status" title="No threshold spikes found" detail={`No service crossed the alert threshold in the selected ${periodLabel.toLowerCase()} window.`} tone="green" />}
                {topErrorService && <InsightRow eyebrow="Largest error contributor" title={`${topErrorService.service} · ${number.format(topErrorService.errors)} errors`} detail={`${Math.round((topErrorService.errors / Math.max(currentErrors, 1)) * 100)}% of selected-period errors. Review its latency trend and recent changes.`} tone="amber" />}
              </div>
            )}

            {activeTab === "pipeline" && (
              <div>
                <p className="pb-1 pt-4 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#53846d]">Telemetry & FinOps data pipeline hygiene</p>
                {rawLoading && <p className="py-3 text-xs text-[#73807d]">Checking source rows…</p>}
                {rawError && <p role="alert" className="my-2 rounded-lg bg-[#fff4f1] p-3 text-xs text-[#80382e]">{rawError}</p>}
                {qualitySummary && (
                  <>
                    <div className="my-3 grid grid-cols-2 gap-2">
                      <div className="rounded-lg bg-[#f6f8f6] p-3"><p className="text-[10px] text-[#89948f]">Raw → cleaned</p><p className="mt-1 text-sm font-semibold text-[#35413c]">{number.format(qualitySummary.rawRows)} → {number.format(qualitySummary.cleanedRows)}</p></div>
                      <div className="rounded-lg bg-[#fff7e9] p-3"><p className="text-[10px] text-[#9b6c1b]">Rows removed</p><p className="mt-1 text-sm font-semibold text-[#6d5122]">{number.format(qualitySummary.droppedRows)} · {qualitySummary.duplicateGroups} duplicate keys</p></div>
                    </div>
                    <InsightRow eyebrow="Other source anomalies" title={`${qualitySummary.mixedCaseRows} casing · ${qualitySummary.nullP95Rows} null p95 · ${qualitySummary.negativeCostRows} negative cost`} detail="Casing is normalized, null latency becomes 0, and negative cost is clamped to 0." tone="amber" />
                    {caseCollision && <InsightRow eyebrow="Needs source-owner review" title={`${String(caseCollision.raw.service)} collides on ${String(caseCollision.raw.date)}`} detail="Lowercasing creates a duplicate service/date key. The pipeline keeps the first row and drops the other; confirm the intended service label upstream." tone="red" />}
                  </>
                )}
                <button type="button" onClick={openDataReview} className="mt-3 w-full rounded-xl border border-[#dfe7e2] bg-[#f8faf8] px-3 py-2.5 text-left text-xs font-semibold text-[#35634c] transition hover:bg-[#edf5ef]">Inspect raw rows and cleaned output ↓</button>
                <p className="mt-2 text-[10px] leading-4 text-[#98a19d]">The raw view is admin-protected and isolated from operational KPIs.</p>
              </div>
            )}

            {activeTab === "finops" && (
              <div>
                <p className="pb-1 pt-4 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#53846d]">Cost efficiency & capacity scaling</p>
                {topCostService && <InsightRow eyebrow="Highest period spend" title={`${topCostService.service} · ${currency.format(topCostService.cost)}`} detail={`${number.format(topCostService.requests)} requests in this period. Compare unit cost and reliability before changing capacity.`} tone="amber" />}
                {topUnitCostService && <InsightRow eyebrow="Highest unit cost" title={`${topUnitCostService.service} · ${currency.format((topUnitCostService.cost / Math.max(topUnitCostService.requests, 1)) * 10_000)} / 10k requests`} detail="A high unit cost is a review signal; check workload mix and service requirements before scaling back." tone="neutral" />}
                {topRegionSpend && <InsightRow eyebrow="Largest regional share" title={`${topRegionSpend.region} · ${currency.format(topRegionSpend.currentCost)}`} detail={`${Math.round(topRegionSpend.shareOfCurrentCost * 100)}% of selected spend${hasPreviousComparison && topRegionSpend.percentChange !== null ? `, ${topRegionSpend.percentChange > 0 ? "+" : ""}${Math.round(topRegionSpend.percentChange)}% vs prior period` : ""}.`} tone="amber" />}
                {hasPreviousComparison ? (
                  <InsightRow eyebrow="Selected period vs previous" title={`${currency.format(currentCost)} vs ${currency.format(previousCost)}`} detail={`${percentChange(currentCost, previousCost)} spend change; error volume ${number.format(currentErrors)} vs ${number.format(previousErrors)} (${percentChange(currentErrors, previousErrors)}).`} tone={currentCost > previousCost ? "amber" : "green"} />
                ) : <InsightRow eyebrow="Comparison" title="More history needed" detail={`The fixture covers ${earliestDate}–${latestDate}; there is not a complete prior ${periodLabel.toLowerCase()} window.`} />}
              </div>
            )}

            {activeTab === "team" && (
              <div>
                <p className="pb-1 pt-4 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#53846d]">Organizational & alerting practices</p>
                <p className="mb-3 text-xs leading-5 text-[#73807d]">The telemetry shows service symptoms, but not team ownership or response quality. Use these signals to drive the operating process:</p>
                <InsightRow eyebrow="1 · Route" title="Assign each service an owner and escalation path" detail={`${activeAlerts.length} current alert signal${activeAlerts.length === 1 ? "" : "s"}; route search degradation to its on-call owner first when applicable.`} tone="red" />
                <InsightRow eyebrow="2 · Acknowledge" title="Set severity and response targets" detail="Define which latency/error-rate changes page on-call, which open a ticket, and who acknowledges each alert." tone="amber" />
                <InsightRow eyebrow="3 · Learn" title="Add deploy and incident annotations" detail="Correlate service changes with the Oct 20–30 search deterioration and record the follow-up owner and outcome." tone="neutral" />
                <div className="mt-3 rounded-xl border border-[#edf0ee] bg-[#fbfcfb] p-3 text-[10px] leading-4 text-[#7f8b85]">Owner, SLO, deployment, on-call acknowledgement, and incident-resolution fields are not present in this fixture, so this dashboard cannot score team response or error-budget health yet.</div>
              </div>
            )}
          </div>
          <div className="border-t border-[#edf0ee] bg-[#fafbf9] px-5 py-3 text-[10px] text-[#929c98]">Decision support · verify signals with your service owners</div>
        </aside>
      </div>
    </main>
  );
}
