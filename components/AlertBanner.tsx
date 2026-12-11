import type { SmartAlert } from "@/lib/types";

interface AlertBannerProps {
  alert: SmartAlert;
  compact?: boolean;
}

export default function AlertBanner({ alert, compact = false }: AlertBannerProps) {
  const metricLabel = alert.metric === "error rate" ? "error rate" : "p95 latency";
  const fromValue = alert.metric === "error rate"
    ? `${(alert.previousValue * 100).toFixed(2)}%`
    : `${Math.round(alert.previousValue)} ms`;
  const toValue = alert.metric === "error rate"
    ? `${(alert.currentValue * 100).toFixed(2)}%`
    : `${Math.round(alert.currentValue)} ms`;

  const increase = Number.isFinite(alert.percentIncrease) ? `+${Math.round(alert.percentIncrease)}%` : "new spike";

  return (
    <div role="alert" className={`flex gap-2.5 rounded-xl border border-[#f3c9c1] bg-[#fff4f1] text-[#80382e] ${compact ? "mt-3 p-3" : "rounded-2xl px-4 py-4 sm:px-5"}`}>
      <span aria-hidden="true" className={`mt-0.5 flex shrink-0 items-center justify-center rounded-full bg-[#ffe1da] text-sm ${compact ? "h-6 w-6" : "h-8 w-8"}`}>!</span>
      <div className="min-w-0">
        <p className={`${compact ? "text-xs" : "text-sm"} font-semibold`}>{alert.service} · {metricLabel} spike</p>
        <p className={`mt-1 leading-5 text-[#96594f] ${compact ? "text-[11px]" : "text-sm"}`}>
          {fromValue} ({alert.comparisonDate}) → {toValue} ({alert.date}), {increase}.
        </p>
      </div>
    </div>
  );
}
