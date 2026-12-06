import { createClient } from "@supabase/supabase-js";
import { connection } from "next/server";
import { env } from "@/env";

/**
 * Daily ping from a Vercel cron job (see vercel.json). Supabase's free plan
 * pauses a project after 7 days without traffic, which would take the demo
 * offline between visits.
 *
 * It sends one query as the anonymous `anon` role, which has no table
 * privileges, so Postgres refuses it. The refusal is the point: it comes from
 * the database, so the project counts as active, and nothing is read or
 * written. It needs no secret and grants nothing a visitor couldn't already
 * do with the publishable key, so the route is public.
 */
export async function GET() {
  await connection();

  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // A GET, not a HEAD: the error code arrives in the response body, which a
  // HEAD response doesn't have.
  const { error } = await supabase.from("tasks").select("id").limit(1);

  // A five-character SQLSTATE (42501, permission denied) means Postgres
  // answered. Anything else (a network error, or a paused project) doesn't.
  const reached = !error || /^[0-9A-Z]{5}$/.test(error.code ?? "");
  return Response.json({ ok: reached }, { status: reached ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
