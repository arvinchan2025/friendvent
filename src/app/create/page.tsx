"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CopyField } from "@/components/CopyField";
import { SiteHeader } from "@/components/SiteHeader";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import type { CreateCalendarResponse } from "@/lib/api-types";
import { apiFetch, errorMessage } from "@/lib/client-api";

const COMMON_TIMEZONES = [
  "UTC",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Madrid",
  "Europe/Rome",
  "Europe/Amsterdam",
  "Europe/Stockholm",
  "Europe/Warsaw",
  "Europe/Istanbul",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "America/Vancouver",
  "America/Mexico_City",
  "America/Sao_Paulo",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Asia/Shanghai",
  "Asia/Hong_Kong",
  "Asia/Singapore",
  "Asia/Taipei",
  "Asia/Bangkok",
  "Asia/Kolkata",
  "Australia/Sydney",
  "Australia/Melbourne",
  "Pacific/Auckland",
];

function defaultStartDate(): string {
  const now = new Date();
  let year = now.getFullYear();
  const startThisYear = new Date(year, 11, 1);
  if (now.getTime() > startThisYear.getTime()) year += 1;
  return `${year}-12-01`;
}

function localTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export default function CreatePage() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [ownerDisplayName, setOwnerDisplayName] = useState("");
  const [timezone, setTimezone] = useState(localTimeZone);
  const [startDate, setStartDate] = useState(defaultStartDate);
  const [dayCount, setDayCount] = useState(24);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [widgetKey, setWidgetKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CreateCalendarResponse | null>(null);

  const timezoneOptions = useMemo(() => {
    const current = localTimeZone();
    return Array.from(new Set([current, ...COMMON_TIMEZONES])).sort();
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
          title,
          description,
          ownerDisplayName,
          timezone,
          startDate,
          dayCount,
          turnstileToken,
        }),
      });
      setResult(response);
      window.scrollTo({ top: 0, behavior: "smooth" });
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
      <div className="page">
        <SiteHeader />
        <main className="panel panel--narrow">
          <p className="section-kicker">Calendar created</p>
          <h1 className="page-title">{result.calendar.title}</h1>
          <p className="section-lede">
            Save the links below now. The management and invite links are shown
            once; the server never stores the raw tokens.
          </p>

          <div className="notice notice--warning">
            <strong>Save your management link.</strong> It is the only way to
            manage this calendar from another device. If you lose it and your
            cookie, management access cannot be recovered.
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
            hint="Never expires unless you generate a new invite. Rotating it invalidates this one."
          />
          <CopyField
            label="Public calendar link"
            value={result.links.public}
            hint="Anyone with this link can read unlocked messages."
          />

          <div className="inline-actions">
            <Link href="/manage" className="button button--primary">
              Open your dashboard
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
        <p className="section-kicker">New calendar</p>
        <h1 className="page-title">Make something small and meaningful.</h1>
        <p className="section-lede">
          You can change the title and description later. The timezone, start
          date, and day count are fixed once the calendar exists, because they
          define every unlock date.
        </p>

        <form className="form" onSubmit={submit}>
          <div className="form-row">
            <div className="field">
              <label className="field-label" htmlFor="title">
                Calendar title
              </label>
              <input
                id="title"
                className="input"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={80}
                required
                placeholder="Our December"
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="owner-name">
                Your display name
              </label>
              <input
                id="owner-name"
                className="input"
                value={ownerDisplayName}
                onChange={(event) => setOwnerDisplayName(event.target.value)}
                maxLength={40}
                required
                placeholder="Alex"
              />
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="description">
              Short description <span className="muted">(optional)</span>
            </label>
            <textarea
              id="description"
              className="textarea"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={500}
              rows={3}
              placeholder="A note for everyone opening the calendar."
            />
            <p className="field-hint">{description.length}/500</p>
          </div>

          <div className="form-row">
            <div className="field">
              <label className="field-label" htmlFor="timezone">
                Timezone
              </label>
              <input
                id="timezone"
                className="input"
                list="timezone-options"
                value={timezone}
                onChange={(event) => setTimezone(event.target.value)}
                required
              />
              <datalist id="timezone-options">
                {timezoneOptions.map((zone) => (
                  <option key={zone} value={zone} />
                ))}
              </datalist>
              <p className="field-hint">Unlocks happen at midnight here.</p>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="start-date">
                First day
              </label>
              <input
                id="start-date"
                className="input"
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                required
              />
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="day-count">
              Number of days
            </label>
            <input
              id="day-count"
              className="input"
              type="number"
              min={1}
              max={31}
              value={dayCount}
              onChange={(event) => setDayCount(Number(event.target.value))}
              required
            />
            <p className="field-hint">Most advent calendars use 24.</p>
          </div>

          <TurnstileWidget
            key={widgetKey}
            action="create_calendar"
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
            {submitting ? "Creating…" : "Create calendar"}
          </button>
        </form>
      </main>
    </div>
  );
}
