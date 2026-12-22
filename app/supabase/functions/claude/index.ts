// Supabase function "claude": reads label photos and writes wine descriptions with Claude.
// The Claude key stays here (a Supabase secret, ANTHROPIC_API_KEY). Only users signed in to
// this project get through, so with sign-ups turned off, only you.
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

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: CORS });
  if (!(await userId(request))) {
    return new Response(JSON.stringify({ error: "Sign in to read labels." }), {
      status: 401, headers: { ...CORS, "content-type": "application/json" },
    });
  }
  return handle(request, env, CORS);
});
