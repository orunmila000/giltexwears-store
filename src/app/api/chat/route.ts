import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { db, ensureSchema } from "@/lib/db";

export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  let body: {token?:string;name?:string;message?:string;orderNumber?:string};
  try { body=await request.json(); } catch { return NextResponse.json({error:"Invalid message."},{status:400}); }
  const message=body.message?.trim();
  if (!message || message.length>2000) return NextResponse.json({error:"Write a message up to 2,000 characters."},{status:400});
  await ensureSchema();
  const token=body.token?.match(/^[a-f0-9]{48}$/) ? body.token : randomBytes(24).toString("hex");
  const client=await db.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "INSERT INTO chat_threads(visitor_token,customer_name,order_number) VALUES($1,$2,$3) ON CONFLICT(visitor_token) DO UPDATE SET updated_at=NOW()",
      [token,body.name?.trim().slice(0,80)||null,body.orderNumber?.trim().slice(0,40)||null]
    );
    const thread=await client.query("SELECT id FROM chat_threads WHERE visitor_token=$1",[token]);
    const saved=await client.query("INSERT INTO chat_messages(thread_id,sender,body) VALUES($1,'customer',$2) RETURNING id,body,created_at",[thread.rows[0].id,message]);
    await client.query("UPDATE chat_threads SET updated_at=NOW() WHERE id=$1",[thread.rows[0].id]);
    await client.query("COMMIT");
    return NextResponse.json({token,threadId:thread.rows[0].id,message:saved.rows[0]},{status:201});
  } catch {
    await client.query("ROLLBACK");
    return NextResponse.json({error:"Live chat is temporarily unavailable."},{status:503});
  } finally { client.release(); }
}
export async function GET(request: NextRequest) {
  const token=request.nextUrl.searchParams.get("token")||"";
  if (!/^[a-f0-9]{48}$/.test(token)) return NextResponse.json({error:"Invalid chat session."},{status:400});
  await ensureSchema();
  const result=await db.query(
    `SELECT m.id,m.sender,m.body,m.created_at FROM chat_messages m
     JOIN chat_threads t ON t.id=m.thread_id WHERE t.visitor_token=$1
     ORDER BY m.id DESC LIMIT 100`,[token]
  );
  return NextResponse.json({messages:result.rows.reverse()});
}
