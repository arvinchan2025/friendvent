import { getCloudflareContext } from "@opennextjs/cloudflare";

export function getEnv(): CloudflareEnv {
  return getCloudflareContext().env;
}

export function getDb(): D1Database {
  const db = getEnv().DB;
  if (!db) {
    throw new Error("D1 binding DB is not configured");
  }
  return db;
}
