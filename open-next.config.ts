import { defineCloudflareConfig } from "@opennextjs/cloudflare";

/**
 * Friendvent does not use ISR, PPR, or Cache Components. Prerendered routes
 * are served from Workers Static Assets and dynamic API routes work without an
 * incremental cache. No R2, KV, Durable Objects, or Queues are provisioned.
 */
export default defineCloudflareConfig();
