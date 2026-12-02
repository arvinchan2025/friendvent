import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { TokenGate } from "@/components/TokenGate";

export const metadata = {
  title: "Opening your Friendvent link",
  robots: { index: false, follow: false },
};

/**
 * Capability-link landing page.
 *
 * This page deliberately contains no analytics, Turnstile, or other
 * third-party scripts. The token lives only in the URL fragment and is
 * exchanged for an HttpOnly cookie by first-party code.
 */
export default function ClaimPage() {
  return (
    <div className="page">
      <TokenGate />
      <SiteHeader />
      <main className="panel panel--narrow">
        <p className="section-kicker">Private link</p>
        <h1 className="page-title">Opening your link…</h1>
        <p className="section-lede">
          Friendvent links sign you in automatically. If you reached this page
          without a link, go back home and open the full link from your host.
        </p>
        <div className="inline-actions">
          <Link href="/" className="button button--primary">
            Back to home
          </Link>
        </div>
      </main>
    </div>
  );
}
