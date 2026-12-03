import Link from "next/link";
import { PhonePreview } from "@/components/advent/PhonePreview";
import {
  PineSpray,
  Sparkle,
} from "@/components/advent/Decorations";

/**
 * Secondary use-case section. The phone preview lives here instead of the
 * hero so the 24-day calendar remains the single first-screen focal point.
 */
export function MobileCase() {
  return (
    <section className="mobile-case" id="mobile-case">
      <div className="mobile-case__panel">
        <PineSpray className="mobile-case__pine" />
        <div className="mobile-case__copy">
          <p className="section-kicker">On the phone</p>
          <h2 className="section-title">
            The same calendar, in their pocket.
          </h2>
          <p className="section-lede">
            Friends can open your invite on a phone, claim a day, and check the
            calendar whenever they like. No app to install, and no account to
            create.
          </p>
          <ul className="mobile-case__points">
            <li>One invite link opens the calendar.</li>
            <li>Friends claim a day from their phone.</li>
            <li>Daily unlocks look the same on every screen.</li>
          </ul>
          <Link href="/#create" className="button button--primary">
            Create your calendar
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="mobile-case__device">
          <div className="mobile-case__glow" aria-hidden="true" />
          <Sparkle className="mobile-case__sparkle" />
          <PhonePreview />
        </div>
      </div>
    </section>
  );
}
