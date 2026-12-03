import { AnalyticsBeacon } from "@/components/AnalyticsBeacon";
import { SiteHeader } from "@/components/SiteHeader";
import { AdventBoard } from "@/components/advent/AdventBoard";
import { FestiveIcon } from "@/components/advent/FestiveIcon";
import { HeartDoodle } from "@/components/advent/Decorations";
import { PhonePreview } from "@/components/advent/PhonePreview";
import { HeroDecor } from "@/components/home/HeroDecor";
import { QuickCreate } from "@/components/QuickCreate";

export default function HomePage() {
  return (
    <div className="page page--home">
      <SiteHeader />

      <main>
        <section className="hero hero--brand">
          <div className="hero__scene" aria-hidden="true" />
          <HeroDecor />

          <div className="hero__grid">
            <div className="hero__copy">
              <h1 className="hero__brand">Friendvent</h1>
              <p className="hero__tagline">
                A little surprise.
                <br />
                <span>A lot of friendship.</span>
                <HeartDoodle className="hero__heart" />
              </p>
              <p className="hero__lede">
                Create a 24-day advent calendar for your friends, filled with
                notes, memories, and warm wishes.
              </p>

              <QuickCreate />

              <p className="hero__note">
                Already invited? Open the full link from your host — it signs
                you in automatically.
              </p>
            </div>

            <div className="hero__center">
              <AdventBoard />
            </div>

            <div className="hero__phone">
              <PhonePreview />
            </div>
          </div>
        </section>

        <div className="home-sections">
          <section className="section" id="how-it-works">
            <p className="section-kicker">How it works</p>
            <h2 className="section-title">Three small steps to a warmer December.</h2>
            <div className="grid grid--three">
              <article className="card step-card">
                <span className="step-card__icon step-card__icon--gold">
                  <FestiveIcon name="gift" />
                </span>
                <span className="step-number">01</span>
                <h3>Make your calendar</h3>
                <p>
                  Type your name and we&apos;ll start a 24-day calendar today, in
                  your timezone, with a private management link and a shareable
                  invite.
                </p>
              </article>
              <article className="card step-card">
                <span className="step-card__icon step-card__icon--green">
                  <FestiveIcon name="holly" />
                </span>
                <span className="step-number">02</span>
                <h3>Invite your people</h3>
                <p>
                  Friends open one link, choose a display name, and claim a day.
                  No accounts, passwords, or email addresses.
                </p>
              </article>
              <article className="card step-card">
                <span className="step-card__icon step-card__icon--red">
                  <FestiveIcon name="heart" />
                </span>
                <span className="step-number">03</span>
                <h3>Open one a day</h3>
                <p>
                  Each note unlocks at midnight in the calendar&apos;s timezone.
                  Locked notes never leave the database — not even hidden in the
                  page.
                </p>
              </article>
            </div>
          </section>

          <section className="section section--split section--about" id="about">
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
        </div>
      </main>

      <footer className="footer footer--brand">
        <span className="footer__brand">Friendvent</span>
        <span className="footer__tagline">A little surprise. A lot of friendship.</span>
      </footer>

      <AnalyticsBeacon />
    </div>
  );
}
