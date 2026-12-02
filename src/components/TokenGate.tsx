"use client";

import { useEffect, useState } from "react";

type TokenKind = "owner" | "join" | "contrib";

const ROUTES: Record<
  TokenKind,
  { endpoint: string; target: string; label: string }
> = {
  owner: {
    endpoint: "/api/auth/owner",
    target: "/manage",
    label: "Opening your management dashboard…",
  },
  join: {
    endpoint: "/api/auth/invite",
    target: "/join",
    label: "Opening this invitation…",
  },
  contrib: {
    endpoint: "/api/auth/contributor",
    target: "/contribute",
    label: "Restoring your contributor session…",
  },
};

function parseHash(hash: string): { kind: TokenKind; token: string } | null {
  const match = /^#(owner|join|contrib)=([A-Za-z0-9_-]{20,256})$/.exec(hash);
  if (!match) return null;
  return { kind: match[1] as TokenKind, token: match[2] };
}

export function TokenGate() {
  const [phase, setPhase] = useState<{
    state: "idle" | "claiming" | "error";
    label?: string;
  }>({ state: "idle" });

  useEffect(() => {
    const parsed = parseHash(window.location.hash);
    if (!parsed) return;

    // Remove the capability from the address bar immediately. It stays only in
    // this component's closure for the duration of the exchange.
    window.history.replaceState(
      null,
      "",
      window.location.pathname + window.location.search
    );

    const route = ROUTES[parsed.kind];
    setPhase({ state: "claiming", label: route.label });

    fetch(route.endpoint, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: parsed.token }),
    })
      .then((response) => {
        if (!response.ok) throw new Error("claim failed");
        window.location.replace(route.target);
      })
      .catch(() => {
        setPhase({ state: "error" });
      });
  }, []);

  if (phase.state === "idle") return null;

  return (
    <div className="token-gate" role="status" aria-live="polite">
      {phase.state === "claiming" ? (
        <>
          <span className="spinner" aria-hidden="true" />
          <p>{phase.label}</p>
        </>
      ) : (
        <>
          <p className="field-error">
            This link is invalid, expired, or has already been replaced.
          </p>
          <p className="muted">
            Ask the host for a fresh link. Capability links are single-purpose and
            never recoverable from the server.
          </p>
        </>
      )}
    </div>
  );
}
