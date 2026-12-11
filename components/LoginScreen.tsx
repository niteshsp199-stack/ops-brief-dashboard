"use client";

import { FormEvent, useState } from "react";

interface LoginScreenProps {
  onLogin: (email: string) => void;
}

export default function LoginScreen({ onLogin }: LoginScreenProps) {
  const [email, setEmail] = useState(process.env.NODE_ENV === "production" ? "" : "*******");
  const [password, setPassword] = useState(process.env.NODE_ENV === "production" ? "" : "*******");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json() as { email?: string; error?: string };
      if (!response.ok || !result.email) throw new Error(result.error ?? "Unable to sign in.");
      onLogin(result.email);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to sign in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f8f5] px-5 py-10">
      <div className="grid w-full max-w-[950px] overflow-hidden rounded-[28px] border border-[#e5ebe6] bg-white shadow-[0_24px_80px_rgba(27,48,38,0.09)] md:min-h-[570px] md:grid-cols-[1.05fr_0.95fr]">
        <section className="relative hidden flex-col justify-between overflow-hidden bg-[#123f34] p-10 text-white md:flex">
          <div className="absolute -right-28 -top-20 h-80 w-80 rounded-full border border-white/10" />
          <div className="absolute -right-16 -top-8 h-56 w-56 rounded-full border border-white/10" />
          <div className="relative">
            <div className="mb-12 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-lg">◈</span>
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#c9ddd3]">Northstar Ops</span>
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#98c1a9]">Operations overview</p>
            <h1 className="mt-4 max-w-sm text-[2.8rem] font-semibold leading-[1.08] tracking-[-0.055em]">Make the next ten minutes count.</h1>
            <p className="mt-5 max-w-sm text-sm leading-6 text-[#c4d7ce]">A calm, focused briefing on service health, emerging risk, and spend.</p>
          </div>
          <div className="relative rounded-2xl border border-white/10 bg-white/[0.06] p-5">
            <div className="flex items-center justify-between text-xs text-[#c4d7ce]"><span>System health</span><span>Last 30 days</span></div>
            <div className="mt-5 flex h-14 items-end gap-2" aria-hidden="true">
              {[30, 46, 34, 54, 43, 62, 50, 72, 58, 86, 66, 96].map((height, index) => (
                <span key={index} className={`flex-1 rounded-t-sm ${index > 8 ? "bg-[#f69a80]" : "bg-[#83c39e]"}`} style={{ height: `${height}%` }} />
              ))}
            </div>
            <p className="mt-3 text-[11px] text-[#9fbbb0]">Spot the signal. Decide with confidence.</p>
          </div>
        </section>

        <section className="flex items-center px-7 py-10 sm:px-10">
          <div className="mx-auto w-full max-w-sm">
            <div className="mb-8 md:hidden">
              <div className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#467a63]">Northstar Ops</div>
              <p className="text-sm text-[#73807d]">Operations overview</p>
            </div>
            <div className="mb-8">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#53846d]">Admin workspace</p>
              <h2 className="mt-3 text-[2rem] font-semibold tracking-[-0.055em] text-[#17211f]">Welcome back</h2>
              <p className="mt-2 text-sm leading-6 text-[#73807d]">Sign in to review service health and today’s priorities.</p>
            </div>
            <form onSubmit={handleSubmit} className="space-y-5">
              <label className="block text-sm font-medium text-[#35413c]">
                Email address
                <input
                  autoComplete="off"
                  autoFocus
                  type="text"
                  inputMode="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Email address"
                  className="mt-2 h-12 w-full rounded-xl border border-[#dfe6e1] bg-white px-3.5 text-sm outline-none transition placeholder:text-[#a8b1ad] focus:border-[#82a992] focus:ring-4 focus:ring-[#e6f1e9]"
                />
              </label>
              <label className="block text-sm font-medium text-[#35413c]">
                Password
                <input
                  autoComplete="off"
                  type="password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  className="mt-2 h-12 w-full rounded-xl border border-[#dfe6e1] bg-white px-3.5 text-sm outline-none transition placeholder:text-[#a8b1ad] focus:border-[#82a992] focus:ring-4 focus:ring-[#e6f1e9]"
                />
              </label>
              {error && <p role="alert" className="rounded-lg bg-[#fff0ed] px-3 py-2.5 text-sm text-[#a13e34]">{error}</p>}
              <button
                type="submit"
                disabled={submitting}
                className="flex h-12 w-full items-center justify-center rounded-xl bg-[#17694f] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#10583f] focus:outline-none focus:ring-4 focus:ring-[#d6ecde] disabled:cursor-wait disabled:opacity-70"
              >
                {submitting ? "Opening dashboard…" : "Go to dashboard"}
              </button>
            </form>
            <p className="mt-6 text-center text-xs text-[#89948f]">Secure admin access · Session expires after 8 hours</p>
          </div>
        </section>
      </div>
    </main>
  );
}
