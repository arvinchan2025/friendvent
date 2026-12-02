declare global {
  interface CloudflareEnv {
    /** Set with `wrangler secret put TURNSTILE_SECRET_KEY`. */
    TURNSTILE_SECRET_KEY?: string;
  }
}

export {};
