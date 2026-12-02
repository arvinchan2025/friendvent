import Script from "next/script";

/**
 * Cloudflare Web Analytics is intentionally limited to the landing page.
 * App routes, calendar ids, and capability links are never sent to analytics.
 */
export function AnalyticsBeacon() {
  const token = process.env.NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN;
  if (!token) return null;

  return (
    <Script
      src="https://static.cloudflareinsights.com/beacon.min.js"
      strategy="afterInteractive"
      data-cf-beacon={JSON.stringify({ token })}
    />
  );
}
