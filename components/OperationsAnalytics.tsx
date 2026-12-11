"use client";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { UsageRecord } from "@/lib/types";

const palette = ["#25866b", "#6a9bce", "#d98a70", "#8c78bd", "#d2a548", "#4c9ca0", "#ca7290", "#8b9b55"];
const number = new Intl.NumberFormat("en-US");
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const currencyCompact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 });
const panelClass = "min-w-0 rounded-2xl border border-[#e8ece9] bg-white p-5 shadow-[0_3px_12px_rgba(24,46,37,0.025)] sm:p-6";

function dayLabel(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function ChartHeading({ title, detail, control }: { title: string; detail: string; control?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-[#202c28]">{title}</h2>
        <p className="mt-1 text-xs leading-5 text-[#89948f]">{detail}</p>
      </div>
      {control}
    </div>
  );
}

interface ServiceSummary {
  service: string;
  requests: number;
  errors: number;
  cost: number;
  p95Sum: number;
  p95Count: number;
  maxP95: number;
}

interface RegionSummary extends ServiceSummary {
  region: string;
}

export default function OperationsAnalytics({
  records,
  startDate,
  endDate,
  rangeLabel,
  selectedService,
  selectedRegion,
  onSelectService,
}: {
  records: UsageRecord[];
  startDate: string;
  endDate: string;
  rangeLabel: string;
  selectedService: string;
  selectedRegion: string;
  onSelectService: (service: string) => void;
}) {
  const allServices = useMemo(() => [...new Set(records.map((row) => row.service))].sort(), [records]);
  const [deepDiveService, setDeepDiveService] = useState("search");

  const periodRecords = useMemo(() => records.filter((row) =>
    row.date >= startDate && row.date <= endDate
    && (selectedService === "all" || row.service === selectedService)
    && (selectedRegion === "all" || row.region === selectedRegion),
  ), [records, startDate, endDate, selectedService, selectedRegion]);

  const chartServices = useMemo(() => [...new Set(periodRecords.map((row) => row.service))].sort(), [periodRecords]);

  const trafficData = useMemo(() => {
    const byDate = new Map<string, { date: string; [key: string]: string | number }>();
    for (const row of periodRecords) {
      const point = byDate.get(row.date) ?? { date: row.date };
      point[row.service] = (typeof point[row.service] === "number" ? point[row.service] as number : 0) + row.requests;
      byDate.set(row.date, point);
    }
    return [...byDate.values()].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  }, [periodRecords]);

  const trafficCadence = useMemo(() => {
    const weekdays: number[] = [];
    const weekends: number[] = [];
    for (const point of trafficData) {
      const date = String(point.date);
      const total = chartServices.reduce((sum, service) => sum + (typeof point[service] === "number" ? point[service] as number : 0), 0);
      const day = new Date(`${date}T00:00:00Z`).getUTCDay();
      (day === 0 || day === 6 ? weekends : weekdays).push(total);
    }
    const average = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
    const weekdayAverage = average(weekdays);
    const weekendAverage = average(weekends);
    const change = weekdayAverage > 0 ? ((weekendAverage - weekdayAverage) / weekdayAverage) * 100 : 0;
    return { weekdayAverage, weekendAverage, change, weekdayCount: weekdays.length, weekendCount: weekends.length };
  }, [trafficData, chartServices]);

  const effectiveDeepDiveService = selectedService === "all" ? deepDiveService : selectedService;
  const deepDiveData = useMemo(() => {
    const rows = periodRecords.filter((row) => row.service === effectiveDeepDiveService);
    const byDate = new Map<string, { date: string; requests: number; errors: number; p95_ms: number }>();
    for (const row of rows) {
      const point = byDate.get(row.date) ?? { date: row.date, requests: 0, errors: 0, p95_ms: 0 };
      point.requests += row.requests;
      point.errors += row.errors;
      point.p95_ms = Math.max(point.p95_ms, row.p95_ms);
      byDate.set(row.date, point);
    }
    return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).map((row) => ({
      ...row,
      errorRate: row.requests > 0 ? (row.errors / row.requests) * 100 : 0,
    }));
  }, [periodRecords, effectiveDeepDiveService]);

  const serviceSummaries = useMemo(() => {
    const summary = new Map<string, ServiceSummary>();
    for (const row of periodRecords) {
      const item = summary.get(row.service) ?? { service: row.service, requests: 0, errors: 0, cost: 0, p95Sum: 0, p95Count: 0, maxP95: 0 };
      item.requests += row.requests;
      item.errors += row.errors;
      item.cost += row.cost_usd;
      if (row.p95_ms > 0) {
        item.p95Sum += row.p95_ms;
        item.p95Count += 1;
        item.maxP95 = Math.max(item.maxP95, row.p95_ms);
      }
      summary.set(row.service, item);
    }
    return [...summary.values()].map((item) => ({
      ...item,
      errorRate: item.requests > 0 ? (item.errors / item.requests) * 100 : 0,
      avgP95: item.p95Count > 0 ? item.p95Sum / item.p95Count : 0,
      costPer10k: item.requests > 0 ? (item.cost / item.requests) * 10_000 : 0,
    })).sort((a, b) => b.errors - a.errors);
  }, [periodRecords]);

  const regionSummaries = useMemo(() => {
    const byRegion = new Map<string, RegionSummary>();
    for (const row of periodRecords) {
      const item = byRegion.get(row.region) ?? { region: row.region, service: "", requests: 0, errors: 0, cost: 0, p95Sum: 0, p95Count: 0, maxP95: 0 };
      item.requests += row.requests;
      item.errors += row.errors;
      item.cost += row.cost_usd;
      if (row.p95_ms > 0) {
        item.p95Sum += row.p95_ms;
        item.p95Count += 1;
        item.maxP95 = Math.max(item.maxP95, row.p95_ms);
      }
      byRegion.set(row.region, item);
    }
    return [...byRegion.values()].map((item) => ({
      ...item,
      errorRate: item.requests > 0 ? (item.errors / item.requests) * 100 : 0,
      avgP95: item.p95Count > 0 ? item.p95Sum / item.p95Count : 0,
    })).sort((a, b) => b.cost - a.cost);
  }, [periodRecords]);

  const spendData = serviceSummaries.map((item) => ({ ...item, label: item.service }));
  const selectedRegionText = selectedRegion === "all" ? "all regions" : selectedRegion;

  return (
    <section className="mt-5" aria-label="Service and FinOps analytics">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2 px-1">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#53846d]">Operational analytics</p>
          <h2 className="mt-1 text-lg font-semibold tracking-[-0.035em] text-[#202c28]">Traffic, reliability & unit cost</h2>
        </div>
        <p className="text-[11px] text-[#89948f]">{number.format(periodRecords.length)} cleaned rows · {chartServices.length} services · {selectedRegionText}</p>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className={panelClass} aria-labelledby="traffic-cadence-title">
          <ChartHeading
            title="Request volume & weekly cadence"
            detail={`Daily requests by service · ${rangeLabel} · ${selectedRegionText}`}
          />
          <div id="traffic-cadence-title" className="sr-only">Request volume by service and day</div>
          {trafficData.length ? (
            <div className="h-[285px] w-full" role="img" aria-label="Stacked area chart showing daily request volume per service">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trafficData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#edf0ee" strokeDasharray="4 5" vertical={false} />
                  <XAxis dataKey="date" tickFormatter={(value: string) => value.slice(8)} tickLine={false} axisLine={false} tick={{ fill: "#929c98", fontSize: 10 }} interval="preserveStartEnd" />
                  <YAxis tickFormatter={(value: number) => compact.format(value)} tickLine={false} axisLine={false} tick={{ fill: "#929c98", fontSize: 10 }} width={48} />
                  <Tooltip labelFormatter={(value) => dayLabel(String(value))} formatter={(value, name) => [number.format(Number(value)), String(name)]} contentStyle={{ border: "1px solid #e8ece9", borderRadius: 12, boxShadow: "0 8px 24px #17211f12" }} />
                  <Legend wrapperStyle={{ fontSize: 10, color: "#73807d" }} />
                  {chartServices.map((service, index) => <Area key={service} type="monotone" dataKey={service} stackId="requests" stroke={palette[index % palette.length]} fill={palette[index % palette.length]} fillOpacity={0.52} connectNulls />)}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : <div className="flex h-[285px] items-center justify-center text-sm text-[#89948f]">No request volume in this period.</div>}
          <div className="mt-3 flex flex-wrap gap-2 border-t border-[#edf0ee] pt-3 text-[11px]">
            <span className="rounded-lg bg-[#f5f8f6] px-2.5 py-1.5 text-[#73807d]">Weekday avg <strong className="ml-1 text-[#35413c]">{compact.format(trafficCadence.weekdayAverage)}</strong></span>
            <span className="rounded-lg bg-[#f5f8f6] px-2.5 py-1.5 text-[#73807d]">Weekend avg <strong className="ml-1 text-[#35413c]">{compact.format(trafficCadence.weekendAverage)}</strong></span>
            <span className={`rounded-lg px-2.5 py-1.5 ${trafficCadence.change < 0 ? "bg-[#edf6f0] text-[#247a5d]" : "bg-[#fff4f1] text-[#a84c40]"}`}>{trafficCadence.change > 0 ? "+" : ""}{Math.round(trafficCadence.change)}% weekend change · {trafficCadence.weekendCount} weekend days</span>
          </div>
        </section>

        <section className={panelClass} aria-label="Latency and error rate deep dive">
          <ChartHeading
            title={`${effectiveDeepDiveService} · latency & error rate`}
            detail={`Daily p95 latency and error rate · ${rangeLabel} · ${selectedRegionText}`}
            control={selectedService === "all" ? (
              <label className="flex shrink-0 items-center gap-2 text-[10px] text-[#73807d]">
                Service
                <select aria-label="Deep dive service" value={deepDiveService} onChange={(event) => setDeepDiveService(event.target.value)} className="h-9 rounded-lg border border-[#e1e7e3] bg-white px-2 text-xs text-[#35413c] outline-none focus:border-[#83ad98]">
                  {allServices.map((service) => <option key={service} value={service}>{service}</option>)}
                </select>
              </label>
            ) : <span className="rounded-lg bg-[#f5f8f6] px-2.5 py-2 text-[10px] text-[#73807d]">Filtered service</span>}
          />
          {deepDiveData.length ? (
            <div className="h-[285px] w-full" role="img" aria-label={`Dual-axis chart of ${effectiveDeepDiveService} p95 latency and error rate over time`}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={deepDiveData} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#edf0ee" strokeDasharray="4 5" vertical={false} />
                  <XAxis dataKey="date" tickFormatter={(value: string) => value.slice(8)} tickLine={false} axisLine={false} tick={{ fill: "#929c98", fontSize: 10 }} interval="preserveStartEnd" />
                  <YAxis yAxisId="latency" tickFormatter={(value: number) => `${number.format(value)}ms`} tickLine={false} axisLine={false} tick={{ fill: "#ad8433", fontSize: 10 }} width={58} />
                  <YAxis yAxisId="rate" orientation="right" tickFormatter={(value: number) => `${value.toFixed(1)}%`} tickLine={false} axisLine={false} tick={{ fill: "#c56f60", fontSize: 10 }} width={44} />
                  <Tooltip labelFormatter={(value) => dayLabel(String(value))} formatter={(value, name) => [name === "p95_ms" ? `${number.format(Number(value))} ms` : `${Number(value).toFixed(2)}%`, name === "p95_ms" ? "p95 latency" : "Error rate"]} contentStyle={{ border: "1px solid #e8ece9", borderRadius: 12, boxShadow: "0 8px 24px #17211f12" }} />
                  <Legend wrapperStyle={{ fontSize: 10, color: "#73807d" }} formatter={(value) => value === "p95_ms" ? "p95 latency (ms)" : "Error rate (%)"} />
                  <Line yAxisId="latency" type="monotone" dataKey="p95_ms" name="p95_ms" stroke="#d2a548" strokeWidth={2.5} dot={{ r: 2.5, fill: "#d2a548" }} activeDot={{ r: 5 }} />
                  <Line yAxisId="rate" type="monotone" dataKey="errorRate" name="errorRate" stroke="#df7967" strokeWidth={2} strokeDasharray="5 4" dot={{ r: 2.5, fill: "#df7967" }} activeDot={{ r: 5 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : <div className="flex h-[285px] items-center justify-center text-sm text-[#89948f]">No latency or error data for this service.</div>}
        </section>

        <section className={panelClass} aria-label="Service spend and unit cost">
          <ChartHeading title="FinOps · spend vs. unit cost" detail={`Spend and cost per 10,000 requests by service · ${rangeLabel} · ${selectedRegionText}`} />
          {spendData.length ? (
            <div className="h-[310px] w-full" role="img" aria-label="Bar and line chart comparing service spend with cost per ten thousand requests">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={spendData} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                  <CartesianGrid stroke="#edf0ee" strokeDasharray="4 5" vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "#7f8b85", fontSize: 9 }} interval={0} angle={-12} textAnchor="end" height={46} />
                  <YAxis yAxisId="spend" tickFormatter={(value: number) => currencyCompact.format(value)} tickLine={false} axisLine={false} tick={{ fill: "#89948f", fontSize: 10 }} width={55} />
                  <YAxis yAxisId="unit" orientation="right" tickFormatter={(value: number) => currency.format(value)} tickLine={false} axisLine={false} tick={{ fill: "#568b72", fontSize: 10 }} width={58} />
                  <Tooltip formatter={(value, name) => [name === "cost" ? currency.format(Number(value)) : `${currency.format(Number(value))} / 10k req`, name === "cost" ? "Period spend" : "Unit cost"]} contentStyle={{ border: "1px solid #e8ece9", borderRadius: 12, boxShadow: "0 8px 24px #17211f12" }} />
                  <Legend wrapperStyle={{ fontSize: 10, color: "#73807d" }} formatter={(value) => value === "cost" ? "Period spend" : "Cost / 10k requests"} />
                  <Bar yAxisId="spend" dataKey="cost" name="cost" fill="#278268" fillOpacity={0.86} radius={[5, 5, 0, 0]} maxBarSize={34} />
                  <Line yAxisId="unit" type="monotone" dataKey="costPer10k" name="costPer10k" stroke="#6a9bce" strokeWidth={2.5} dot={{ r: 3, fill: "#6a9bce" }} activeDot={{ r: 5 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : <div className="flex h-[310px] items-center justify-center text-sm text-[#89948f]">No spend records in this period.</div>}
          <p className="mt-2 text-[10px] leading-4 text-[#98a19d]">Separate axes show total dollars and normalized cost efficiency; hover a service for exact values.</p>
        </section>

        <section className={panelClass} aria-label="Regional spend and reliability">
          <ChartHeading title="Regional spend & reliability" detail={`Cost share, mean p95 latency and error rate · ${rangeLabel}`} />
          {regionSummaries.length ? (
            <div className="grid items-center gap-3 sm:grid-cols-[minmax(140px,0.85fr)_minmax(0,1.4fr)]">
              <div className="h-[245px] w-full" role="img" aria-label="Donut chart showing spend distribution across regions">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={regionSummaries} dataKey="cost" nameKey="region" innerRadius="54%" outerRadius="82%" paddingAngle={3} stroke="#fff" strokeWidth={2}>
                      {regionSummaries.map((item, index) => <Cell key={item.region} fill={palette[index % palette.length]} />)}
                    </Pie>
                    <Tooltip formatter={(value) => [currency.format(Number(value)), "Spend"]} contentStyle={{ border: "1px solid #e8ece9", borderRadius: 12, boxShadow: "0 8px 24px #17211f12" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2.5">
                {regionSummaries.map((item, index) => {
                  const totalSpend = regionSummaries.reduce((sum, region) => sum + region.cost, 0);
                  const share = totalSpend > 0 ? (item.cost / totalSpend) * 100 : 0;
                  return (
                    <article key={item.region} className="rounded-xl border border-[#edf0ee] bg-[#fbfcfb] p-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="flex min-w-0 items-center gap-2 truncate text-xs font-semibold text-[#35413c]"><span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: palette[index % palette.length] }} />{item.region}</span>
                        <span className="shrink-0 text-xs font-semibold text-[#35413c]">{currency.format(item.cost)}</span>
                      </div>
                      <div className="mt-2 flex flex-wrap justify-between gap-x-3 gap-y-1 text-[10px] text-[#89948f]">
                        <span>{share.toFixed(1)}% of spend</span><span>p95 {Math.round(item.avgP95)} ms</span><span>{item.errorRate.toFixed(2)}% errors</span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#edf1ee]"><div className="h-full rounded-full" style={{ width: `${Math.max(2, share)}%`, backgroundColor: palette[index % palette.length] }} /></div>
                    </article>
                  );
                })}
              </div>
            </div>
          ) : <div className="flex h-[285px] items-center justify-center text-sm text-[#89948f]">No regional records in this period.</div>}
        </section>
      </div>

      <section className={`${panelClass} mt-4`} aria-label="Service reliability and unit economics table">
        <ChartHeading title="Service performance & unit economics" detail={`Sorted by error volume · click a service to apply the dashboard filter · ${rangeLabel} · ${selectedRegionText}`} />
        {serviceSummaries.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e9eeeb] text-[10px] font-semibold uppercase tracking-[0.1em] text-[#89948f]">
                  <th scope="col" className="px-3 py-3">Service</th>
                  <th scope="col" className="px-3 py-3 text-right">Requests</th>
                  <th scope="col" className="px-3 py-3 text-right">Errors</th>
                  <th scope="col" className="px-3 py-3 text-right">Error rate</th>
                  <th scope="col" className="px-3 py-3 text-right">Avg p95</th>
                  <th scope="col" className="px-3 py-3 text-right">Spend</th>
                  <th scope="col" className="px-3 py-3 text-right">$/10k req</th>
                  <th scope="col" className="px-3 py-3 text-right">Health</th>
                </tr>
              </thead>
              <tbody>
                {serviceSummaries.map((item) => {
                  const status = item.errorRate >= 1 || item.avgP95 >= 1000
                    ? { label: "Degraded", classes: "bg-[#fff0ed] text-[#a84c40]" }
                    : item.errorRate >= 0.5 || item.avgP95 >= 400
                      ? { label: "Watch", classes: "bg-[#fff7e9] text-[#9b6c1b]" }
                      : { label: "Healthy", classes: "bg-[#edf6f0] text-[#247a5d]" };
                  return (
                    <tr key={item.service} className="border-b border-[#f0f3f1] last:border-0 hover:bg-[#fafcfb]">
                      <th scope="row" className="px-3 py-3 text-left font-medium">
                        <button type="button" onClick={() => onSelectService(selectedService === item.service ? "all" : item.service)} className="font-semibold text-[#235b43] hover:underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-[#83ad98]">{item.service}</button>
                      </th>
                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-[#52615a]">{number.format(item.requests)}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums font-semibold text-[#35413c]">{number.format(item.errors)}</td>
                      <td className={`whitespace-nowrap px-3 py-3 text-right tabular-nums ${item.errorRate >= 1 ? "font-semibold text-[#b64d40]" : "text-[#52615a]"}`}>{item.errorRate.toFixed(2)}%</td>
                      <td className={`whitespace-nowrap px-3 py-3 text-right tabular-nums ${item.avgP95 >= 400 ? "font-semibold text-[#9b6c1b]" : "text-[#52615a]"}`}>{Math.round(item.avgP95)} ms</td>
                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-[#247a5d]">{currency.format(item.cost)}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-[#52615a]">{currency.format(item.costPer10k)}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-right"><span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${status.classes}`}>{status.label}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <div className="py-10 text-center text-sm text-[#89948f]">No service data matches these filters.</div>}
        <p className="mt-3 text-[10px] leading-4 text-[#98a19d]">Latency averages exclude missing values normalized to zero. Health labels use error rate (0.5% watch, 1% degraded) and average p95 thresholds (400 ms watch, 1,000 ms degraded).</p>
      </section>
    </section>
  );
}
