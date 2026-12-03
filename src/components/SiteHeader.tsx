import Link from "next/link";
import { BrandMark } from "@/components/brand/BrandMark";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/" className="brand" aria-label="Friendvent home">
        <BrandMark className="brand__mark" />
        <span className="brand__name">Friendvent</span>
      </Link>

      <div className="site-header__right">
        <nav className="site-nav" aria-label="Primary">
          <Link href="/#create">Create</Link>
          <Link href="/#calendar-preview">Explore</Link>
          <Link href="/#about">About</Link>
        </nav>
        <Link href="/#create" className="header-cta">
          <span className="header-cta__long">Start Your Friendvent</span>
          <span className="header-cta__short">Start</span>
          <span className="header-cta__arrow" aria-hidden="true">
            →
          </span>
        </Link>
      </div>
    </header>
  );
}
