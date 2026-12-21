"use client";

import { FormEvent, useState } from "react";
import { api } from "@/lib/api";
import { HudButton } from "./HudButton";
import { SpaceBackdrop } from "./SpaceBackdrop";

export function AuthScreen({ firstRun, onAuthed }: { firstRun: boolean; onAuthed: () => void }) {
  const [mode, setMode] = useState<"signup" | "signin">(firstRun ? "signup" : "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api(mode === "signup" ? "/api/auth/signup" : "/api/auth/signin", {
        method: "POST",
        body: JSON.stringify({ email, password, displayName }),
      });
      onAuthed();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not continue.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <SpaceBackdrop paused={false} accent="#38bdf8" />
      <div className="auth-wrap">
        <form className="panel auth-card" onSubmit={submit}>
          <div className="row" style={{ marginBottom: 12 }}>
            <div style={{ width: 42, height: 42, borderRadius: 12, background: "linear-gradient(135deg, #38bdf8, #a78bfa)", display: "grid", placeItems: "center", fontWeight: 900, color: "#021018" }}>J</div>
            <div>
              <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: "0.04em" }}>JARVIS AGENCY</div>
              <div className="muted">Private command terminal · isolated workspace</div>
            </div>
          </div>
          {firstRun && (
            <div className="banner" style={{ marginBottom: 12 }}>
              First-run setup: the first account created becomes the Owner Admin and unlocks the Admin Console.
            </div>
          )}
          <div className="tabs" style={{ marginBottom: 12 }}>
            <HudButton variant="chip" active={mode === "signup"} onClick={() => setMode("signup")}>Create workspace</HudButton>
            <HudButton variant="chip" active={mode === "signin"} onClick={() => setMode("signin")}>Sign in</HudButton>
          </div>
          {mode === "signup" && (
            <label className="stack" style={{ gap: 6, marginBottom: 10 }}>
              <span className="faint">Display name</span>
              <input className="field" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Operator" />
            </label>
          )}
          <label className="stack" style={{ gap: 6, marginBottom: 10 }}>
            <span className="faint">Email</span>
            <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label className="stack" style={{ gap: 6, marginBottom: 12 }}>
            <span className="faint">Password</span>
            <input className="field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
          </label>
          {error && <div className="banner" style={{ marginBottom: 12, color: "#fecdd3", borderColor: "rgba(251,113,133,0.4)", background: "rgba(251,113,133,0.1)" }}>{error}</div>}
          <HudButton type="submit" disabled={busy} style={{ width: "100%" }}>
            {busy ? "Working…" : mode === "signup" ? "Create isolated workspace" : "Enter terminal"}
          </HudButton>
          <p className="faint" style={{ marginTop: 12 }}>
            Wallets are public addresses only. This terminal never asks for private keys, seed phrases, or brokerage passwords.
          </p>
        </form>
      </div>
    </>
  );
}
