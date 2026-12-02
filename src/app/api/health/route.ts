import type { NextRequest } from "next/server";
import { json, runApi } from "@/lib/http";

export async function GET(request: NextRequest) {
  return runApi(request, "GET /api/health", async () =>
    json({ ok: true, service: "friendvent" })
  );
}
