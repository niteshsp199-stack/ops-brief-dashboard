"use client";

import { useEffect, useState } from "react";
import Dashboard from "@/components/Dashboard";
import LoginScreen from "@/components/LoginScreen";

type AuthState = "checking" | "signed-out" | "signed-in";

export default function OperationsApp() {
  const [authState, setAuthState] = useState<AuthState>("checking");
  const [email, setEmail] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session")
      .then(async (response) => {
        if (!response.ok) return null;
        return response.json() as Promise<{ authenticated: boolean; email?: string }>;
      })
      .then((session) => {
        if (!active) return;
        if (session?.authenticated && session.email) {
          setEmail(session.email);
          setAuthState("signed-in");
        } else {
          setAuthState("signed-out");
        }
      })
      .catch(() => { if (active) setAuthState("signed-out"); });
    return () => { active = false; };
  }, []);

  if (authState === "checking") {
    return <main className="flex min-h-screen items-center justify-center bg-[#f5f8f5] text-sm text-[#73807d]">Checking your session…</main>;
  }
  if (authState === "signed-out") {
    return <LoginScreen onLogin={(value) => { setEmail(value); setAuthState("signed-in"); }} />;
  }
  return <Dashboard adminEmail={email} onLogout={() => setAuthState("signed-out")} />;
}
