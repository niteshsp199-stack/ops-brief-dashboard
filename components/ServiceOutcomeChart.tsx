"use client";

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface ServiceOutcomePoint {
  service: string;
  successes: number;
  errors: number;
}

const number = new Intl.NumberFormat("en-US");

export default function ServiceOutcomeChart({
  data,
  periodLabel,
  regionLabel,
}: {
  data: ServiceOutcomePoint[];
  periodLabel: string;
  regionLabel: string;
}) {
  return (
    <section className="mt-5 rounded-2xl border border-[#e8ece9] bg-white p-5 shadow-[0_3px_12px_rgba(24,46,37,0.025)] sm:p-6" aria-labelledby="service-outcomes-title">
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h2 id="service-outcomes-title" className="text-base font-semibold tracking-tight text-[#202c28]">Service outcomes · all services</h2>
          <p className="mt-1 text-xs text-[#89948f]">Successful requests and errors · {periodLabel} · {regionLabel}</p>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-[10px] text-[#73807d]">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-[#278268]" />Successful requests · left axis</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-[#df7967]" />Errors · right axis</span>
        </div>
      </div>
      {data.length ? (
        <div className="h-[310px] w-full" role="img" aria-label="Bar chart comparing successful requests and errors for every service">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 10, right: 4, left: 0, bottom: 4 }} barGap={5}>
              <CartesianGrid stroke="#edf0ee" strokeDasharray="4 5" vertical={false} />
              <XAxis dataKey="service" tickLine={false} axisLine={false} tick={{ fill: "#7f8b85", fontSize: 10 }} interval={0} dy={8} />
              <YAxis yAxisId="requests" tickLine={false} axisLine={false} tick={{ fill: "#89948f", fontSize: 10 }} width={52} tickFormatter={(value: number) => number.format(value)} />
              <YAxis yAxisId="errors" orientation="right" tickLine={false} axisLine={false} tick={{ fill: "#b66a5c", fontSize: 10 }} width={45} tickFormatter={(value: number) => number.format(value)} />
              <Tooltip
                labelFormatter={(label) => String(label)}
                formatter={(value, name) => [number.format(Number(value)), name === "successes" ? "Successful requests" : "Errors"]}
                contentStyle={{ border: "1px solid #e8ece9", borderRadius: 12, boxShadow: "0 8px 24px #17211f12" }}
              />
              <Bar yAxisId="requests" dataKey="successes" name="successes" fill="#278268" radius={[4, 4, 0, 0]} maxBarSize={32} />
              <Bar yAxisId="errors" dataKey="errors" name="errors" fill="#df7967" radius={[4, 4, 0, 0]} maxBarSize={32} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="flex h-[250px] items-center justify-center text-sm text-[#89948f]">No service outcomes in this period.</div>
      )}
      <p className="mt-2 text-[10px] text-[#98a19d]">This breakdown includes every service; the region and time filters above apply. Successes and errors use separate axes to keep both visible.</p>
    </section>
  );
}
