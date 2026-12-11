interface KpiCardProps {
  label: string;
  value: string;
  detail: string;
  accent?: "red" | "green" | "blue";
  icon: string;
  badge?: string;
}

const accents = {
  red: "bg-[#fff0ed] text-[#bc4d3f]",
  green: "bg-[#eaf5ef] text-[#247a5d]",
  blue: "bg-[#edf2fa] text-[#54729e]",
};

export default function KpiCard({ label, value, detail, accent = "green", icon, badge }: KpiCardProps) {
  return (
    <article className="rounded-2xl border border-[#e8ece9] bg-white p-5 shadow-[0_3px_12px_rgba(24,46,37,0.025)] sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-[#73807d]">{label}</p>
          {badge && <span className="mt-2 inline-flex rounded-full bg-[#f1f5f2] px-2 py-1 text-[10px] font-medium text-[#60736a]">{badge}</span>}
        </div>
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl text-lg ${accents[accent]}`} aria-hidden="true">{icon}</span>
      </div>
      <p className="mt-5 truncate text-[2rem] font-semibold tracking-[-0.06em] text-[#17211f] sm:text-[2.25rem]" title={value}>{value}</p>
      <p className="mt-1.5 text-xs text-[#8b9692]">{detail}</p>
    </article>
  );
}
