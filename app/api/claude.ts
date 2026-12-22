// Vercel function: POST /api/claude. Only for a Vercel deploy; the usual home of this is the
// Supabase function (supabase/functions/claude). Needs APP_PASSCODE too, which the app sends
// in the x-app-passcode header (set in the app's Settings), so strangers can't use the key.
import { handle } from "../src/server/claude";

const env = (name: string) => process.env[name];

export async function POST(request: Request): Promise<Response> {
  const passcode = env("APP_PASSCODE");
  const json = (body: unknown, status: number) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  if (!passcode) return json({ error: "Server is missing APP_PASSCODE." }, 500);
  if (request.headers.get("x-app-passcode") !== passcode) return json({ error: "Wrong passcode." }, 401);
  return handle(request, env);
}
