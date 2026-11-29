import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { db, ensureSchema } from "@/lib/db";
import { hashPassword, issueSession } from "@/lib/control-auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  let body: { email?: string; password?: string; token?: string };
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid setup request." }, { status: 400 }); }

  const expected = process.env.CONTROL_SETUP_TOKEN || "";
  const supplied = body.token || "";
  const expectedBytes = Buffer.from(expected);
  const suppliedBytes = Buffer.from(supplied);
  const valid = expectedBytes.length === suppliedBytes.length && expectedBytes.length >= 40 &&
    timingSafeEqual(expectedBytes, suppliedBytes);
  const owner = (process.env.CONTROL_OWNER_EMAIL || "").trim().toLowerCase();
  if (!valid || !owner || body.email?.trim().toLowerCase() !== owner) {
    return NextResponse.json({ error: "This setup link is invalid or expired." }, { status: 403 });
  }
  if (!body.password || body.password.length < 14 || body.password.length > 128) {
    return NextResponse.json({ error: "Use a password of at least 14 characters." }, { status: 400 });
  }

  await ensureSchema();
  const client = await db.connect();
  let committed = false;
  try {
    await client.query("BEGIN");
    // Serialize first-time setup to prevent simultaneous requests creating competing owner accounts.
    await client.query("SELECT pg_advisory_xact_lock($1)", [731905221]);
    const existing = await client.query("SELECT COUNT(*)::int AS count FROM control_users");
    if (existing.rows[0].count > 0) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Initial setup has already been completed. Sign in instead." }, { status: 409 });
    }
    const created = await client.query(
      "INSERT INTO control_users(email,password_hash) VALUES($1,$2) RETURNING id,email",
      [owner, await hashPassword(body.password)]
    );
    await client.query("COMMIT");
    committed = true;
    const response = NextResponse.json({ ok: true, user: created.rows[0] });
    await issueSession(Number(created.rows[0].id), response);
    return response;
  } catch (error) {
    if (!committed) await client.query("ROLLBACK").catch(() => {});
    console.error("First-time owner setup failed:", error);
    return NextResponse.json({ error: "Secure setup could not be completed. Please try again." }, { status: 503 });
  } finally { client.release(); }
}
