import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { db, ensureSchema } from "@/lib/db";
import { issueSession, verifyPassword } from "@/lib/control-auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  let body: { email?: string; password?: string };
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid sign-in request." }, { status: 400 }); }

  const email = body.email?.trim().toLowerCase() || "";
  const password = body.password || "";
  if (!email || email.length > 180 || !password || password.length > 128) {
    return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });
  }

  try {
    await ensureSchema();
    const address = request.headers.get("x-real-ip") ||
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const attemptKey = createHash("sha256").update(address + "\0" + email).digest("hex");
    const state = await db.query("SELECT locked_until FROM control_login_attempts WHERE attempt_key=$1", [attemptKey]);
    if (state.rows[0]?.locked_until && new Date(state.rows[0].locked_until).getTime() > Date.now()) {
      return NextResponse.json({ error: "Too many sign-in attempts. Wait 15 minutes and try again." }, { status: 429 });
    }

    const result = await db.query(
      "SELECT id,email,password_hash FROM control_users WHERE email=$1 AND active=TRUE LIMIT 1",
      [email]
    );
    const user = result.rows[0];
    if (!user) {
      const count = await db.query("SELECT COUNT(*)::int AS count FROM control_users");
      if (count.rows[0].count === 0) {
        return NextResponse.json({ error: "The private account has not been created yet. Complete the secure first-time setup before signing in." }, { status: 409 });
      }
    }

    const passwordValid = user ? await verifyPassword(password, user.password_hash) : false;
    if (!user || !passwordValid) {
      const attempt = await db.query(
        `INSERT INTO control_login_attempts(attempt_key,attempts,window_started_at,locked_until)
         VALUES($1,1,NOW(),NULL)
         ON CONFLICT(attempt_key) DO UPDATE SET
           attempts=CASE WHEN control_login_attempts.window_started_at < NOW()-INTERVAL '15 minutes' THEN 1 ELSE control_login_attempts.attempts+1 END,
           window_started_at=CASE WHEN control_login_attempts.window_started_at < NOW()-INTERVAL '15 minutes' THEN NOW() ELSE control_login_attempts.window_started_at END,
           locked_until=CASE WHEN control_login_attempts.window_started_at < NOW()-INTERVAL '15 minutes' THEN NULL
                             WHEN control_login_attempts.attempts+1 >= 8 THEN NOW()+INTERVAL '15 minutes'
                             ELSE control_login_attempts.locked_until END
         RETURNING attempts,locked_until`,
        [attemptKey]
      );
      if (attempt.rows[0].locked_until) {
        return NextResponse.json({ error: "Too many sign-in attempts. Wait 15 minutes and try again." }, { status: 429 });
      }
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    }

    await db.query("DELETE FROM control_login_attempts WHERE attempt_key=$1", [attemptKey]);
    const response = NextResponse.json({ ok: true, user: { id: user.id, email: user.email } });
    await issueSession(Number(user.id), response);
    return response;
  } catch (error) {
    console.error("Control Centre sign-in unavailable:", error);
    return NextResponse.json({ error: "The Control Centre is temporarily unavailable. Please try again shortly." }, { status: 503 });
  }
}
