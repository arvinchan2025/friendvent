"use client";

import Link from "next/link";
import { useState } from "react";
import { CopyField } from "@/components/CopyField";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import type { CreateCalendarResponse } from "@/lib/api-types";
import { apiFetch, errorMessage } from "@/lib/client-api";

function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function todayLocalISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function QuickCreate() {
  const [name, setName] = useState("");
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [widgetKey, setWidgetKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CreateCalendarResponse | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ownerDisplayName = name.trim();
    if (!ownerDisplayName) {
      setError("Enter your name first.");
      return;
    }
    if (!turnstileToken) {
      setError("Wait for the human check to finish, then try again.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await apiFetch<CreateCalendarResponse>("/api/calendars", {
        method: "POST",
        body: JSON.stringify({
          title: `${ownerDisplayName}'s Friendvent`,
          description: "",
          ownerDisplayName,
          timezone: browserTimeZone(),
          startDate: todayLocalISO(),
          dayCount: 24,
          turnstileToken,
        }),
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

  if (result) {
    return (
      <section className="quick-result" id="create" aria-live="polite">
        <p className="section-kicker">Your calendar is ready</p>
        <h2 className="quick-result__title">Save these links.</h2>
        <p className="section-lede">
          Your management link is private. Your invite link is the one to send
          to friends.
        </p>

        <div className="notice notice--warning">
          <strong>The management link is shown once.</strong> Save it somewhere
          safe — it is the only way to manage this calendar from another device.
        </div>

        <CopyField
          label="Management link (keep private)"
          value={result.links.owner}
          secret
          hint="Opens your dashboard on any device."
        />
        <CopyField
          label="Invite link (share with friends)"
          value={result.links.invite}
          hint="Friends use this to join and claim a day."
        />
        <CopyField
          label="Public calendar link"
          value={result.links.public}
          hint="Use this for people who only want to read the calendar."
        />

        <div className="inline-actions">
          <Link href="/manage" className="button button--primary">
            Open your dashboard
          </Link>
        </div>
      </section>
    );
  }

  return (
    <form className="quick-form" id="create" onSubmit={submit}>
      <label className="sr-only" htmlFor="quick-name">
        Your name
      </label>
      <div className="quick-form__row">
        <input
          id="quick-name"
          className="input quick-form__input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={40}
          autoComplete="given-name"
          placeholder="Your name"
          required
        />
        <button
          type="submit"
          className="button button--primary quick-form__button"
          disabled={
            submitting || !turnstileToken || name.trim().length === 0
          }
        >
          {submitting ? (
            "Creating…"
          ) : (
            <>
              Create Your Friendvent
              <span className="quick-form__arrow" aria-hidden="true">
                →
              </span>
            </>
          )}
        </button>
      </div>

      <TurnstileWidget
        key={widgetKey}
        action="create_calendar"
        appearance="interaction-only"
        onToken={setTurnstileToken}
      />

      {error ? (
        <p className="notice notice--error" role="alert">
          {error}
        </p>
      ) : null}

      <p className="quick-form__hint">
        Starts today · 24 days · your local timezone.{" "}
        <Link href="/create">Want different dates or a title?</Link>
      </p>
    </form>
  );
}
