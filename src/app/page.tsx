import Link from "next/link";
import { AnalyticsBeacon } from "@/components/AnalyticsBeacon";
import { QuickCreate } from "@/components/QuickCreate";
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
        <section className="hero hero--quick">
          <div className="hero__copy">
            <p className="hero__eyebrow">One name. One link. One small daily surprise.</p>
            <h1 className="hero__title">
              Type your name.
              <br />
              Get your calendar link.
            </h1>
            <p className="hero__lede">
              Friendvent starts a 24-day calendar for you today. Share one link;
              friends claim a day and write a note. Nothing opens early.
            </p>

            <QuickCreate />

            <p className="hero__note">
              Already invited? Open the full link from your host — it signs you
              in automatically. Prefer to choose a title, start date, or fewer
              days?{" "}
              <Link href="/create">Use advanced setup</Link>.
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
          <h2 className="section-title">Less setup. More notes.</h2>
          <div className="grid grid--three">
            <article className="card">
              <span className="step-number">01</span>
              <h3>Enter a name</h3>
              <p>
                We create a 24-day calendar starting today, in your timezone,
                and give you a private management link plus a shareable invite
                link.
              </p>
            </article>
            <article className="card">
              <span className="step-number">02</span>
              <h3>Friends claim a day</h3>
              <p>
                They open the invite, choose a display name, and pick an open
                day. No account, password, or email required.
              </p>
            </article>
            <article className="card">
              <span className="step-number">03</span>
              <h3>One note a day</h3>
              <p>
                Each note unlocks at midnight in the calendar&apos;s timezone.
                Locked notes are never sent to the browser.
              </p>
            </article>
          </div>
        </section>

        <section className="section section--split">
          <div>
            <p className="section-kicker">Private by design</p>
            <h2 className="section-title">A small circle, not a feed.</h2>
            <p className="section-lede">
              Friendvent is intentionally quiet. There is no public directory,
              no account graph, and no advertising. Links are capabilities;
              messages are revealed only by the server.
            </p>
          </div>
          <ul className="privacy-list">
            <li>No account, email address, or password.</li>
            <li>Locked messages never leave the database.</li>
            <li>Management, invite, and contributor links are stored as hashes.</li>
            <li>Bot checks and rate limits protect every write path.</li>
          </ul>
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
