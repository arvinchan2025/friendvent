import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/" className="brand" aria-label="Friendvent home">
        <span className="brand__mark" aria-hidden="true">
          F
        </span>
        <span className="brand__name">Friendvent</span>
      </Link>
      <nav className="site-nav" aria-label="Primary">
        <Link href="/create">Create a calendar</Link>
        <Link href="/#how-it-works">How it works</Link>
      </nav>
    </header>
  );
}
