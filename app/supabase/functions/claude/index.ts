// Supabase function "claude": reads label photos and writes wine descriptions with Claude.
// The Claude key stays here (a Supabase secret, ANTHROPIC_API_KEY). Only users signed in to
// this project get through, and each only up to the day's limits in supabase/ai.sql (run it once):
// AI_DAILY_PER_USER (default 30) and AI_DAILY_TOTAL (default 500) reads a day.
// Deployed bundled into one file: see scripts/deploy-function.sh.
import { handle } from "../../../src/server/claude";

declare const Deno: { env: { get(name: string): string | undefined }; serve(h: (r: Request) => Promise<Response>): void };
const env = (name: string) => Deno.env.get(name);

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
  "access-control-allow-methods": "POST, OPTIONS",
};

/** The signed-in user behind the request's token, checked with Supabase Auth; null if none. */
async function userId(request: Request): Promise<string | null> {
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return null;
  const res = await fetch(`${env("SUPABASE_URL")}/auth/v1/user`, {
    headers: { authorization: auth, apikey: env("SUPABASE_ANON_KEY") ?? "" },
  });
  if (!res.ok) return null;
  const user = await res.json().catch(() => null);
  return typeof user?.id === "string" && user.role === "authenticated" ? user.id : null;
}

/** Count one Claude read for this user; false over the day's limits, or when ai.sql hasn't been run. */
async function take(request: Request): Promise<boolean> {
  const res = await fetch(`${env("SUPABASE_URL")}/rest/v1/rpc/ai_take`, {
    method: "POST",
    headers: { authorization: request.headers.get("authorization") ?? "", apikey: env("SUPABASE_ANON_KEY") ?? "", "content-type": "application/json" },
    body: JSON.stringify({ per_user: Number(env("AI_DAILY_PER_USER") || 30), total: Number(env("AI_DAILY_TOTAL") || 500) }),
  });
  return res.ok && (await res.json().catch(() => false)) === true;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: CORS });
  if (!(await userId(request))) {
    return new Response(JSON.stringify({ error: "Sign in to read labels." }), {
      status: 401, headers: { ...CORS, "content-type": "application/json" },
    });
  }
  return handle(request, env, CORS, () => take(request));
});
