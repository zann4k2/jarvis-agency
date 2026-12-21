"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { AuthScreen } from "@/components/AuthScreen";
import { Terminal, type SessionPayload } from "@/components/Terminal";

export default function HomePage() {
  const [ready, setReady] = useState(false);
  const [firstRun, setFirstRun] = useState(false);
  const [session, setSession] = useState<SessionPayload | null>(null);

  const load = useCallback(async () => {
    try {
      const boot = await api<{ firstRun: boolean }>("/api/auth/bootstrap");
      setFirstRun(boot.firstRun);
    } catch {
      setFirstRun(false);
    }
    try {
      const me = await api<SessionPayload>("/api/auth/me");
      setSession(me);
    } catch {
      setSession(null);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (!ready) {
    return <div className="auth-wrap"><div className="panel">Booting Jarvis Agency…</div></div>;
  }

  if (!session) {
    return <AuthScreen firstRun={firstRun} onAuthed={() => void load()} />;
  }

  return (
    <Terminal
      initial={session}
      onSignOut={async () => {
        await api("/api/auth/signout", { method: "POST", body: "{}" });
        setSession(null);
        await load();
      }}
    />
  );
}
