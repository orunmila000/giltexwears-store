import { NextRequest,NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { db,ensureSchema } from "@/lib/db";
import { hashPassword,issueSession } from "@/lib/control-auth";
export const runtime="nodejs";
export async function POST(request:NextRequest) {
  let body:{email?:string;password?:string;token?:string};
  try{body=await request.json();}catch{return NextResponse.json({error:"Invalid setup request."},{status:400});}
  const expected=process.env.CONTROL_SETUP_TOKEN||"";
  const supplied=body.token||"";
  const expectedBytes=Buffer.from(expected); const suppliedBytes=Buffer.from(supplied);\n  const valid=expectedBytes.length===suppliedBytes.length && expectedBytes.length>=40 && timingSafeEqual(expectedBytes,suppliedBytes);
  const owner=(process.env.CONTROL_OWNER_EMAIL||"").toLowerCase();
  if(!valid||!owner||body.email?.trim().toLowerCase()!==owner) return NextResponse.json({error:"This setup link is invalid or expired."},{status:403});
  if(!body.password||body.password.length<14||body.password.length>128) return NextResponse.json({error:"Use a password of at least 14 characters."},{status:400});
  await ensureSchema();
  const existing=await db.query("SELECT COUNT(*)::int AS count FROM control_users");
  if(existing.rows[0].count>0) return NextResponse.json({error:"Initial setup has already been completed. Sign in instead."},{status:409});
  const created=await db.query("INSERT INTO control_users(email,password_hash) VALUES($1,$2) RETURNING id,email",[owner,await hashPassword(body.password)]);
  const response=NextResponse.json({ok:true,user:created.rows[0]});
  await issueSession(Number(created.rows[0].id),response);
  return response;
}
