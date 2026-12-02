"use client";

import { useEffect, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import type { PublicCalendarResponse } from "@/lib/api-types";
import { apiFetch, ClientApiError, errorMessage } from "@/lib/client-api";
import { formatCivilDate } from "@/lib/format";

export function PublicCalendar({ publicId }: { publicId: string }) {
  const [data, setData] = useState<PublicCalendarResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<PublicCalendarResponse>(
      `/api/calendars/${encodeURIComponent(publicId)}`
    )
      .then((response) => {
        if (!cancelled) setData(response);
      })
      .catch((caught) => {
        if (cancelled) return;
        if (caught instanceof ClientApiError && caught.status === 404) {
          setNotFound(true);
        } else {
          setError(errorMessage(caught));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [publicId]);

  if (loading) {
    return (
      <div className="page">
        <SiteHeader />
        <main className="panel panel--narrow">
          <p className="loading">Opening the calendar…</p>
        </main>
      </div>
    );
  }

  if (notFound || !data) {
    return (
      <div className="page">
        <SiteHeader />
        <main className="panel panel--narrow">
          <p className="section-kicker">Calendar</p>
          <h1 className="page-title">This calendar is not available.</h1>
          <p className="section-lede">
            The link may be incomplete, or the host may have archived the
            calendar.
          </p>
        </main>
      </div>
    );
  }

  const unlockedCount = data.days.filter((day) => day.unlocked).length;
  const messageCount = data.days.filter((day) => day.message).length;

  return (
    <div className="page">
      <SiteHeader />
      <main className="dashboard">
        <header className="dashboard__header">
          <div>
            <p className="section-kicker">
              {data.calendar.ownerDisplayName}&apos;s calendar
            </p>
            <h1 className="page-title">{data.calendar.title}</h1>
            {data.calendar.description ? (
              <p className="section-lede">{data.calendar.description}</p>
            ) : null}
            <p className="muted">
              Starts {formatCivilDate(data.calendar.startDate)} ·{" "}
              {data.calendar.dayCount} days · {data.calendar.timezone}
            </p>
          </div>
          <div className="stat-row">
            <span className="stat">
              <strong>{unlockedCount}</strong> unlocked
            </span>
            <span className="stat">
              <strong>{messageCount}</strong> notes inside
            </span>
          </div>
        </header>

        {error ? (
          <p className="notice notice--error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="day-grid day-grid--public">
          {data.days.map((day) => (
            <article
              key={day.dayNumber}
              className={`day-card ${
                day.unlocked
                  ? day.message
                    ? "day-card--unlocked"
                    : "day-card--empty"
                  : "day-card--sealed"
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
              {day.unlocked ? (
                day.message ? (
                  <>
                    <p className="day-card__body">{day.message.body}</p>
                    <p className="day-card__author">— {day.message.authorName}</p>
                  </>
                ) : (
                  <p className="day-card__status">No note for this day.</p>
                )
              ) : (
                <div className="sealed">
                  <span className="sealed__stamp" aria-hidden="true">
                    Sealed
                  </span>
                  <p className="day-card__status">
                    Opens {formatCivilDate(day.unlockDate)}
                  </p>
                </div>
              )}
            </article>
          ))}
        </div>

        <p className="field-hint">
          Locked notes are filtered on the server. They are not present in this
          page source or the API response.
        </p>
      </main>
    </div>
  );
}
