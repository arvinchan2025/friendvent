"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import type {
  ContributorDashboardResponse,
  ContributorDay,
} from "@/lib/api-types";
import { apiFetch, ClientApiError, errorMessage } from "@/lib/client-api";
import { formatCivilDate } from "@/lib/format";

function EditMessageForm({
  day,
  onSaved,
}: {
  day: ContributorDay;
  onSaved: () => Promise<void>;
}) {
  const message = day.message;
  const [body, setBody] = useState(message?.body ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!message) return null;

  if (!message.editable) {
    return (
      <div className="message-editor">
        <p className="message-editor__body">{message.body}</p>
        <p className="field-hint">Unlocked — this message can no longer be edited.</p>
      </div>
    );
  }

  const messageId = message.id;

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/api/contributor/messages/${messageId}`, {
        method: "PATCH",
        body: JSON.stringify({ body }),
      });
      await onSaved();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="message-editor" onSubmit={save}>
      <label className="field-label" htmlFor={`edit-${messageId}`}>
        Your message for day {day.dayNumber}
      </label>
      <textarea
        id={`edit-${messageId}`}
        className="textarea"
        rows={4}
        maxLength={2000}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        required
      />
      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="inline-actions">
        <span className="field-hint">{body.length}/2000</span>
        <button
          type="submit"
          className="button button--secondary button--small"
          disabled={busy || body.trim().length === 0}
        >
          {busy ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}

export default function ContributePage() {
  const [data, setData] = useState<ContributorDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selectedDay, setSelectedDay] = useState<number | "">("");
  const [body, setBody] = useState("");
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [widgetKey, setWidgetKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch<ContributorDashboardResponse>(
        "/api/contributor/me"
      );
      setData(response);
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

  const claimable = data ? data.days.filter((day) => day.canClaim) : [];
  const chosenDay: number | "" =
    typeof selectedDay === "number" &&
    claimable.some((d) => d.dayNumber === selectedDay)
      ? selectedDay
      : (claimable[0]?.dayNumber ?? "");
  const myDays = data ? data.days.filter((day) => day.message) : [];

  async function claim(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (chosenDay === "" || !turnstileToken) {
      setError("Choose a day and complete the human check.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/api/contributor/messages", {
        method: "POST",
        body: JSON.stringify({
          dayNumber: chosenDay,
          body,
          turnstileToken,
        }),
      });
      setBody("");
      setSelectedDay("");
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
          <p className="loading">Loading your days…</p>
        </main>
      </div>
    );
  }

  if (unauthorized || !data) {
    return (
      <div className="page">
        <SiteHeader />
        <main className="panel panel--narrow">
          <p className="section-kicker">Contributor</p>
          <h1 className="page-title">This device needs your contributor link.</h1>
          <p className="section-lede">
            Open the invite link from the host, or the personal recovery link you
            saved when you joined. Both restore your contributor session.
          </p>
          <Link href="/" className="button button--primary">
            Back to home
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="page">
      <SiteHeader />
      <main className="dashboard">
        <header className="dashboard__header">
          <div>
            <p className="section-kicker">Contributing as {data.contributor.displayName}</p>
            <h1 className="page-title">{data.calendar.title}</h1>
            <p className="muted">
              Starts {formatCivilDate(data.calendar.startDate)} ·{" "}
              {data.calendar.dayCount} days · {data.calendar.timezone}
            </p>
          </div>
          <a
            href={`/c/${data.calendar.publicId}`}
            className="button button--ghost button--small"
          >
            View public calendar
          </a>
        </header>

        {error ? (
          <p className="notice notice--error" role="alert">
            {error}
          </p>
        ) : null}

        <section className="panel">
          <h2 className="section-title">Claim a day</h2>
          {claimable.length === 0 ? (
            <p className="muted">
              There are no open future days right now. A day opens up only if it
              has not been claimed and has not unlocked yet.
            </p>
          ) : (
            <form className="form" onSubmit={claim}>
              <div className="field">
                <label className="field-label" htmlFor="claim-day">
                  Day
                </label>
                <select
                  id="claim-day"
                  className="select"
                  value={chosenDay}
                  onChange={(event) =>
                    setSelectedDay(Number(event.target.value))
                  }
                >
                  {claimable.map((day) => (
                    <option key={day.dayNumber} value={day.dayNumber}>
                      Day {day.dayNumber} · {formatCivilDate(day.unlockDate)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="claim-body">
                  Your message
                </label>
                <textarea
                  id="claim-body"
                  className="textarea"
                  rows={5}
                  maxLength={2000}
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  required
                  placeholder="A memory, a joke, a small kindness."
                />
                <p className="field-hint">
                  {body.length}/2000 · You can edit until the day unlocks.
                </p>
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
                {busy ? "Claiming…" : "Claim this day"}
              </button>
            </form>
          )}
        </section>

        <section className="panel">
          <h2 className="section-title">Your messages</h2>
          {myDays.length === 0 ? (
            <p className="muted">
              You have not claimed a day yet. Pick an open day above.
            </p>
          ) : (
            <div className="stack">
              {myDays.map((day) => (
                <article key={day.dayNumber} className="message-card">
                  <div className="day-card__top">
                    <span className="day-card__number">
                      {String(day.dayNumber).padStart(2, "0")}
                    </span>
                    <span className="day-card__date">
                      {formatCivilDate(day.unlockDate)}
                      {day.message?.editable ? " · editable" : " · unlocked"}
                    </span>
                  </div>
                  <EditMessageForm day={day} onSaved={load} />
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="panel">
          <h2 className="section-title">The calendar</h2>
          <div className="day-grid">
            {data.days.map((day) => {
              const unlocked = day.unlockDate <= data.calendar.today;
              return (
                <article
                  key={day.dayNumber}
                  className={`day-card ${
                    day.mine
                      ? "day-card--mine"
                      : day.claimed
                        ? "day-card--claimed"
                        : "day-card--open"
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
                  <p className="day-card__status">
                    {day.mine
                      ? "Your message"
                      : day.claimed
                        ? "Claimed by a friend"
                        : unlocked
                          ? "No message"
                          : "Open"}
                  </p>
                </article>
              );
            })}
          </div>
          <p className="field-hint">
            A contributor sees only their own locked message and the public
            view of unlocked messages. Other locked notes are never sent to this
            browser.
          </p>
        </section>
      </main>
    </div>
  );
}
