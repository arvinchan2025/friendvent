import Link from "next/link";
import { AnalyticsBeacon } from "@/components/AnalyticsBeacon";
import { SiteHeader } from "@/components/SiteHeader";

const previewDays = [
  { day: 1, state: "open" },
  { day: 2, state: "open" },
  { day: 3, state: "sealed" },
  { day: 4, state: "sealed" },
  { day: 5, state: "sealed" },
  { day: 6, state: "sealed" },
  { day: 7, state: "sealed" },
  { day: 8, state: "sealed" },
];

export default function HomePage() {
  return (
    <div className="page">
      <SiteHeader />

      <main>
        <section className="hero">
          <div className="hero__copy">
            <p className="hero__eyebrow">A private calendar for your favourite people</p>
            <h1 className="hero__title">
              One message a day,
              <br />
              from the people who know you.
            </h1>
            <p className="hero__lede">
              Make a calendar, send one link, and let friends fill the days.
              Nothing opens early. No accounts, no app, no noise — just a small
              daily surprise.
            </p>
            <div className="hero__actions">
              <Link href="/create" className="button button--primary">
                Create a calendar
              </Link>
              <a href="#how-it-works" className="button button--ghost">
                How it works
              </a>
            </div>
            <p className="hero__note">
              Got an invite or management link? Open the full link from your host —
              it signs you in automatically.
            </p>
          </div>

          <div className="hero__aside" aria-hidden="true">
            <div className="calendar-preview">
              <div className="calendar-preview__top">
                <span>December</span>
                <span className="calendar-preview__badge">24 days</span>
              </div>
              <div className="calendar-preview__grid">
                {previewDays.map((entry) => (
                  <div
                    key={entry.day}
                    className={`mini-day mini-day--${entry.state}`}
                  >
                    <span className="mini-day__number">
                      {String(entry.day).padStart(2, "0")}
                    </span>
                    {entry.state === "open" ? (
                      <span className="mini-day__heart">♥</span>
                    ) : (
                      <span className="mini-day__seal" />
                    )}
                  </div>
                ))}
              </div>
              <p className="calendar-preview__caption">
                Today&apos;s note from <strong>Maya</strong>
              </p>
            </div>
          </div>
        </section>

        <section className="section" id="how-it-works">
          <p className="section-kicker">How it works</p>
          <h2 className="section-title">Small effort. Very good payoff.</h2>
          <div className="grid grid--four">
            <article className="card">
              <span className="step-number">01</span>
              <h3>Make the calendar</h3>
              <p>
                Pick a start date, a timezone, and how many days you want to
                celebrate. You choose the title and sign it with your name.
              </p>
            </article>
            <article className="card">
              <span className="step-number">02</span>
              <h3>Send one link</h3>
              <p>
                Friends open the invite, choose a display name, and pick a day.
                No sign-up, no password, no email address.
              </p>
            </article>
            <article className="card">
              <span className="step-number">03</span>
              <h3>Fill the days</h3>
              <p>
                Each friend writes one note. They can edit until their day
                unlocks. You can see everything and fill any gaps.
              </p>
            </article>
            <article className="card">
              <span className="step-number">04</span>
              <h3>Open one a day</h3>
              <p>
                The calendar reveals a message at midnight in your timezone.
                Locked notes are never sent to the browser — not even hidden in
                the page.
              </p>
            </article>
          </div>
        </section>

        <section className="section section--split">
          <div>
            <p className="section-kicker">Private by design</p>
            <h2 className="section-title">Built for a small circle, not a feed.</h2>
            <p className="section-lede">
              Friendvent is intentionally quiet. There is no public directory, no
              account graph, and no advertising. Messages are stored in Cloudflare
              D1, protected by capability links and server-side unlock checks.
            </p>
          </div>
          <ul className="privacy-list">
            <li>No account, email address, or password.</li>
            <li>Locked messages never leave the database.</li>
            <li>Links are secrets; the server stores only their hashes.</li>
            <li>Bot checks and rate limits protect every write path.</li>
          </ul>
        </section>

        <section className="section cta-band">
          <div>
            <p className="section-kicker">Ready when you are</p>
            <h2 className="section-title">Start a calendar for your people.</h2>
          </div>
          <Link href="/create" className="button button--primary">
            Create a calendar
          </Link>
        </section>
      </main>

      <footer className="footer">
        <span>Friendvent</span>
        <span className="muted">A small calendar for a small circle.</span>
      </footer>

      <AnalyticsBeacon />
    </div>
  );
}
