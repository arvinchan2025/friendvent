import { AdventCalendar } from "@/components/advent/AdventCalendar";
import {
  FestiveIcon,
} from "@/components/advent/FestiveIcon";
import {
  PineGarland,
  RibbonBow,
} from "@/components/advent/Decorations";
import { BrandMark } from "@/components/brand/BrandMark";

export function PhonePreview() {
  return (
    <div className="phone-preview" aria-hidden="true">
      <div className="phone-preview__frame">
        <div className="phone-preview__notch" />
        <div className="phone-preview__screen">
          <div className="phone-preview__status">
            <span>9:41</span>
            <span className="phone-preview__status-icons">
              <i />
              <i />
              <i />
            </span>
          </div>

          <div className="phone-preview__header">
            <span className="phone-preview__brand">
              <BrandMark className="phone-preview__brand-mark" />
              <span>Friendvent</span>
            </span>
            <span className="phone-preview__menu">
              <i />
              <i />
            </span>
          </div>

          <div className="phone-preview__garland" aria-hidden="true">
            <PineGarland />
          </div>
          <div className="phone-preview__ribbon">
            <RibbonBow />
          </div>

          <div className="phone-preview__calendar">
            <AdventCalendar variant="mini" />
          </div>

          <div className="phone-preview__day">
            <p className="phone-preview__day-title">
              <span aria-hidden="true">✦</span> Day 1{" "}
              <span aria-hidden="true">✦</span>
            </p>
            <div className="phone-preview__note">
              <span className="phone-preview__thumb">
                <FestiveIcon name="tree" />
              </span>
              <span className="phone-preview__note-copy">
                The Christmas journey begins!{" "}
                <span aria-hidden="true">✨</span>
              </span>
              <span className="phone-preview__arrow" aria-hidden="true">
                →
              </span>
            </div>
            <div className="phone-preview__cta">
              <span className="phone-preview__gift" aria-hidden="true">
                <FestiveIcon name="gift" />
              </span>
              Unlock Today&apos;s Surprise
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
