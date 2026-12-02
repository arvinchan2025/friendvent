"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CopyField } from "@/components/CopyField";
import { SiteHeader } from "@/components/SiteHeader";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import type { OwnerCalendarResponse } from "@/lib/api-types";
import { apiFetch, ClientApiError, errorMessage } from "@/lib/client-api";
import { formatCivilDate, formatDateTime } from "@/lib/format";

export default function ManagePage() {
  const [data, setData] = useState<OwnerCalendarResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dayNumber, setDayNumber] = useState<number | "">("");
  const [body, setBody] = useState("");
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [widgetKey, setWidgetKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<OwnerCalendarResponse>(
        "/api/owner/calendar"
      );
      setData(response);
      setTitle(response.calendar.title);
      setDescription(response.calendar.description ?? "");
      setUnauthorized(false);
    } catch (caught) {
      if (caught instanceof ClientApiError && caught.status === 401) {
        setUnauthorized(true);
      } else {
        setError(errorMessage(caught));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openDays = data
    ? data.days.filter(
        (day) => !day.claimed && day.unlockDate > data.calendar.today
      )
    : [];

  const chosenDay: number | "" =
    typeof dayNumber === "number" ? dayNumber : (openDays[0]?.dayNumber ?? "");

  async function saveMetadata(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/api/owner/calendar", {
        method: "PATCH",
        body: JSON.stringify({ title, description }),
      });
      await load();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function toggleArchive() {
    if (!data) return;
    const nextStatus = data.calendar.status === "active" ? "archived" : "active";
    if (
      nextStatus === "archived" &&
      !window.confirm(
        "Archive this calendar? The public link and new contributions stop working. You can restore it later."
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/api/owner/calendar", {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      await load();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function rotateInvite() {
    if (
      !window.confirm(
        "Generate a new invite? The current invite link stops working immediately. Existing contributors keep access."
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await apiFetch<{ inviteLink: string }>(
        "/api/owner/invite",
        { method: "POST" }
      );
      setInviteLink(response.inviteLink);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function submitOwnerMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (chosenDay === "" || !turnstileToken) {
      setError("Choose a day and complete the human check.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/api/owner/messages", {
        method: "POST",
        body: JSON.stringify({
          dayNumber: chosenDay,
          body,
          turnstileToken,
        }),
      });
      setBody("");
      setDayNumber("");
      setTurnstileToken(null);
      setWidgetKey((key) => key + 1);
      await load();
    } catch (caught) {
      setError(errorMessage(caught));
      setTurnstileToken(null);
      setWidgetKey((key) => key + 1);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="page">
        <SiteHeader />
        <main className="panel panel--narrow">
          <p className="loading">Loading your calendar…</p>
        </main>
      </div>
    );
  }

  if (unauthorized || !data) {
    return (
      <div className="page">
        <SiteHeader />
        <main className="panel panel--narrow">
          <p className="section-kicker">Management</p>
          <h1 className="page-title">This device needs your management link.</h1>
          <p className="section-lede">
            Open the full management link from when you created the calendar. It
            sets a secure cookie on this device. The raw token is never stored on
            the server, so we cannot resend it.
          </p>
          <Link href="/" className="button button--primary">
            Back to home
          </Link>
        </main>
      </div>
    );
  }

  const archived = data.calendar.status === "archived";

  return (
    <div className="page">
      <SiteHeader />
      <main className="dashboard">
        <header className="dashboard__header">
          <div>
            <p className="section-kicker">Management</p>
            <h1 className="page-title">{data.calendar.title}</h1>
            <p className="muted">
              Starts {formatCivilDate(data.calendar.startDate)} ·{" "}
              {data.calendar.dayCount} days · {data.calendar.timezone}
            </p>
          </div>
          <div className="inline-actions">
            <span className={`pill pill--${archived ? "archived" : "active"}`}>
              {archived ? "Archived" : "Active"}
            </span>
            <button
              type="button"
              className="button button--secondary button--small"
              onClick={() => void toggleArchive()}
              disabled={busy}
            >
              {archived ? "Restore" : "Archive"}
            </button>
          </div>
        </header>

        {error ? (
          <p className="notice notice--error" role="alert">
            {error}
          </p>
        ) : null}

        {archived ? (
          <p className="notice notice--warning">
            This calendar is archived. The public link and new contributions are
            disabled. Restore it to reopen.
          </p>
        ) : null}

        <section className="panel">
          <h2 className="section-title">Share</h2>
          <div className="stack">
            <CopyField
              label="Public calendar link"
              value={data.links.public}
              hint="Share this with people who should read the calendar. Only unlocked messages are shown."
            />
            <div className="inline-actions">
              <button
                type="button"
                className="button button--secondary"
                onClick={() => void rotateInvite()}
                disabled={busy || archived}
              >
                Generate new invite link
              </button>
            </div>
            {inviteLink ? (
              <CopyField
                label="New invite link (shown once)"
                value={inviteLink}
                secret
                hint="Share it with friends who should contribute. The previous invite no longer works."
              />
            ) : (
              <p className="field-hint">
                Invites are shown once. Generating a new one invalidates the
                previous invite but keeps existing contributors.
              </p>
            )}
          </div>
        </section>

        <section className="panel">
          <h2 className="section-title">Calendar details</h2>
          <form className="form" onSubmit={saveMetadata}>
            <div className="field">
              <label className="field-label" htmlFor="manage-title">
                Title
              </label>
              <input
                id="manage-title"
                className="input"
                value={title}
                maxLength={80}
                onChange={(event) => setTitle(event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="manage-description">
                Description
              </label>
              <textarea
                id="manage-description"
                className="textarea"
                value={description}
                maxLength={500}
                rows={3}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>
            <button
              type="submit"
              className="button button--secondary"
              disabled={busy}
            >
              Save details
            </button>
          </form>
        </section>

        {!archived ? (
          <section className="panel">
            <h2 className="section-title">Write into an open day</h2>
            {openDays.length === 0 ? (
              <p className="muted">
                Every future day is either claimed or already unlocked.
              </p>
            ) : (
              <form className="form" onSubmit={submitOwnerMessage}>
                <div className="form-row">
                  <div className="field">
                    <label className="field-label" htmlFor="owner-day">
                      Day
                    </label>
                    <select
                      id="owner-day"
                      className="select"
                      value={chosenDay}
                      onChange={(event) =>
                        setDayNumber(Number(event.target.value))
                      }
                    >
                      {openDays.map((day) => (
                        <option key={day.dayNumber} value={day.dayNumber}>
                          Day {day.dayNumber} ·{" "}
                          {formatCivilDate(day.unlockDate)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="owner-body">
                    Message
                  </label>
                  <textarea
                    id="owner-body"
                    className="textarea"
                    rows={5}
                    maxLength={2000}
                    value={body}
                    onChange={(event) => setBody(event.target.value)}
                    required
                    placeholder="Write something they will be glad to find."
                  />
                  <p className="field-hint">{body.length}/2000</p>
                </div>
                <TurnstileWidget
                  key={widgetKey}
                  action="submit_message"
                  onToken={setTurnstileToken}
                />
                <button
                  type="submit"
                  className="button button--primary"
                  disabled={busy || !turnstileToken}
                >
                  {busy ? "Saving…" : "Claim this day"}
                </button>
              </form>
            )}
          </section>
        ) : null}

        <section className="panel">
          <h2 className="section-title">Days</h2>
          <div className="day-grid">
            {data.days.map((day) => (
              <article
                key={day.dayNumber}
                className={`day-card ${
                  day.claimed ? "day-card--claimed" : "day-card--open"
                }`}
              >
                <div className="day-card__top">
                  <span className="day-card__number">
                    {String(day.dayNumber).padStart(2, "0")}
                  </span>
                  <span className="day-card__date">
                    {formatCivilDate(day.unlockDate)}
                  </span>
                </div>
                {day.message ? (
                  <>
                    <p className="day-card__body">{day.message.body}</p>
                    <p className="day-card__author">
                      — {day.message.authorName}
                      {day.message.isOwner ? " (you)" : ""}
                    </p>
                  </>
                ) : (
                  <p className="day-card__status">
                    {day.unlockDate > data.calendar.today
                      ? "Open for a contribution"
                      : "No message"}
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>

        <section className="panel">
          <h2 className="section-title">Contributors</h2>
          {data.contributors.length === 0 ? (
            <p className="muted">No one has joined yet.</p>
          ) : (
            <ul className="contributor-list">
              {data.contributors.map((contributor) => (
                <li key={contributor.displayName} className="contributor">
                  <span>{contributor.displayName}</span>
                  <span className="muted">
                    {contributor.messageCount} message
                    {contributor.messageCount === 1 ? "" : "s"} · joined{" "}
                    {formatDateTime(contributor.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
