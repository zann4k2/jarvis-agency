"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { AuthScreen } from "@/components/AuthScreen";
import { BootIntro } from "@/components/BootIntro";
import { Terminal, type SessionPayload } from "@/components/Terminal";

export default function HomePage() {
  const [ready, setReady] = useState(false);
  const [firstRun, setFirstRun] = useState(false);
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [showBoot, setShowBoot] = useState(false);

  // Trigger cinematic cyber-boot animation on client mount (prevents SSR hydration mismatch)
  useEffect(() => {
    setShowBoot(true);
  }, []);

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

  const agencyName = session?.workspace.agencyName ?? "JARVIS AGENCY";

  return (
    <>
      {showBoot && <BootIntro agencyName={agencyName} onDone={() => setShowBoot(false)} />}
      {!ready ? (
        <div className="auth-wrap">
          <div className="panel cyber-corners mono">Booting Jarvis Agency…</div>
        </div>
      ) : !session ? (
        <AuthScreen firstRun={firstRun} onAuthed={() => void load()} />
      ) : (
        <Terminal
          initial={session}
          onSignOut={async () => {
            await api("/api/auth/signout", { method: "POST", body: "{}" });
            setSession(null);
            await load();
          }}
        />
      )}
    </>
  );
}
