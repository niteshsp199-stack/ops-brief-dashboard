"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface ChartPoint {
  date: string;
  errors: number;
  previousErrors?: number;
}

export default function ErrorTrendChart({ data, showPrevious = false }: { data: ChartPoint[]; showPrevious?: boolean }) {
  return (
    <div className="h-[300px] w-full" role="img" aria-label="Line chart showing daily errors over the last 30 days">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 12, right: 10, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#edf0ee" strokeDasharray="4 5" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={(value: string) => value.slice(8)}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "#929c98", fontSize: 11 }}
            dy={10}
            interval="preserveStartEnd"
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: "#929c98", fontSize: 11 }}
            width={58}
            tickFormatter={(value: number) => value.toLocaleString("en-US")}
          />
          <Tooltip
            labelFormatter={(value) => `Oct ${String(value).slice(8)}`}
            formatter={(value, name) => [Number(value).toLocaleString("en-US"), name === "previousErrors" ? "Previous period" : "Selected period"]}
            contentStyle={{ border: "1px solid #e8ece9", borderRadius: 12, boxShadow: "0 8px 24px #17211f12" }}
          />
          {showPrevious && <Line type="monotone" dataKey="previousErrors" name="previousErrors" stroke="#aab5af" strokeWidth={2} strokeDasharray="5 5" dot={false} activeDot={{ r: 4 }} />}
          <Line type="monotone" dataKey="errors" stroke="#198365" strokeWidth={2.5} dot={false} activeDot={{ r: 5, fill: "#198365", stroke: "white", strokeWidth: 2 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
