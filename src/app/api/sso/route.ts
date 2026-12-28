import type { NextRequest } from "next/server";
import { apriSessione } from "@/lib/auth";
import { ensureReady } from "@/lib/bootstrap";
import { query } from "@/lib/db";
import { verificaSso } from "@/lib/sso";

export const dynamic = "force-dynamic";

// Relative redirects: behind the proxy the app does not know its public address.
const vai = (path: string) =>
  new Response(null, { status: 303, headers: { Location: path, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });

export async function GET(request: NextRequest) {
  const page = verificaSso(request.nextUrl.searchParams.get("token"), "sobar");
  if (!page) return vai("/login");
  await ensureReady();
  const found = await query<{ id: number; password_hash: string }>(`SELECT id, password_hash FROM utenti WHERE username = 'admin'`);
  if (!found.rows[0]) return vai("/login");
  await apriSessione(found.rows[0]);
  return vai(page);
}
