"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CopyField } from "@/components/CopyField";
import { SiteHeader } from "@/components/SiteHeader";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import type { InviteInfoResponse, JoinResponse } from "@/lib/api-types";
import { apiFetch, ClientApiError, errorMessage } from "@/lib/client-api";
import { formatCivilDate } from "@/lib/format";

export default function JoinPage() {
  const [info, setInfo] = useState<InviteInfoResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [widgetKey, setWidgetKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<JoinResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<InviteInfoResponse>("/api/invite")
      .then((response) => {
        if (!cancelled) setInfo(response);
      })
      .catch((caught) => {
        if (!cancelled) {
          if (caught instanceof ClientApiError && caught.status === 401) {
            setUnauthorized(true);
          } else {
            setError(errorMessage(caught));
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function join(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!turnstileToken) {
      setError("Wait for the human check to finish, then try again.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const response = await apiFetch<JoinResponse>("/api/join", {
        method: "POST",
        body: JSON.stringify({ displayName, turnstileToken }),
      });
      setResult(response);
    } catch (caught) {
      setError(errorMessage(caught));
      setTurnstileToken(null);
      setWidgetKey((key) => key + 1);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="page">
        <SiteHeader />
        <main className="panel panel--narrow">
          <p className="loading">Checking your invitation…</p>
        </main>
      </div>
    );
  }

  if (unauthorized || !info) {
    return (
      <div className="page">
        <SiteHeader />
        <main className="panel panel--narrow">
          <p className="section-kicker">Invitation</p>
          <h1 className="page-title">This invite link is not active.</h1>
          <p className="section-lede">
            It may have expired, been rotated by the host, or the calendar may be
            archived. Ask the host for a fresh invite link.
          </p>
          <Link href="/" className="button button--primary">
            Back to home
          </Link>
        </main>
      </div>
    );
  }

  if (result) {
    return (
      <div className="page">
        <SiteHeader />
        <main className="panel panel--narrow">
          <p className="section-kicker">You&apos;re in</p>
          <h1 className="page-title">Welcome, {result.contributor.displayName}.</h1>
          <p className="section-lede">
            You joined <strong>{result.calendar.title}</strong>. Save your
            personal recovery link below — it restores your session on another
            device.
          </p>
          <div className="notice notice--warning">
            <strong>This link is shown once.</strong> Anyone who has it can edit
            your messages. Keep it private.
          </div>
          <CopyField
            label="Your contributor recovery link"
            value={result.recoveryLink}
            secret
            hint="Open it on another device to restore your contributor session."
          />
          <div className="inline-actions">
            <Link href="/contribute" className="button button--primary">
              Choose a day
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="page">
      <SiteHeader />
      <main className="panel panel--narrow">
        <p className="section-kicker">Invitation</p>
        <h1 className="page-title">{info.calendar.title}</h1>
        <p className="section-lede">
          {info.calendar.ownerDisplayName} invited you to contribute. Starts{" "}
          {formatCivilDate(info.calendar.startDate)} ·{" "}
          {info.calendar.dayCount} days.
        </p>

        <form className="form" onSubmit={join}>
          <div className="field">
            <label className="field-label" htmlFor="display-name">
              How should your name appear?
            </label>
            <input
              id="display-name"
              className="input"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              maxLength={40}
              required
              placeholder="Your first name"
            />
            <p className="field-hint">
              This is visible to the host and on your unlocked message. No
              account is created.
            </p>
          </div>

          <TurnstileWidget
            key={widgetKey}
            action="join_calendar"
            onToken={setTurnstileToken}
          />

          {error ? (
            <p className="notice notice--error" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            className="button button--primary"
            disabled={submitting || !turnstileToken}
          >
            {submitting ? "Joining…" : "Join this calendar"}
          </button>
        </form>
      </main>
    </div>
  );
}
