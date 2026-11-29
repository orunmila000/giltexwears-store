import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { NextRequest, NextResponse } from "next/server";
import { db, ensureSchema } from "@/lib/db";
const scrypt=promisify(scryptCallback);
const COOKIE="gt_control_session";
export async function hashPassword(password:string) {
  const salt=randomBytes(16).toString("hex");
  const key=await scrypt(password,salt,64) as Buffer;
  return `scrypt:${salt}:${key.toString("hex")}`;
}
export async function verifyPassword(password:string,stored:string) {
  const [scheme,salt,hex]=stored.split(":");
  if(scheme!=="scrypt"||!salt||!hex) return false;
  const key=await scrypt(password,salt,64) as Buffer;
  const expected=Buffer.from(hex,"hex");
  return expected.length===key.length && timingSafeEqual(expected,key);
}
const digest=(token:string)=>createHash("sha256").update(token).digest("hex");
export async function issueSession(userId:number,response:NextResponse) {
  await ensureSchema();
  const token=randomBytes(32).toString("hex");
  await db.query("INSERT INTO control_sessions(token_hash,user_id,expires_at) VALUES($1,$2,NOW()+INTERVAL '12 hours')",[digest(token),userId]);
  response.cookies.set(COOKIE,token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict",path:"/",maxAge:12*60*60});
}
export async function currentControlUser(request:NextRequest) {
  const token=request.cookies.get(COOKIE)?.value;
  if(!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  await ensureSchema();
  const result=await db.query(
    `SELECT u.id,u.email FROM control_sessions s JOIN control_users u ON u.id=s.user_id
     WHERE s.token_hash=$1 AND s.expires_at>NOW() AND u.active=TRUE LIMIT 1`,[digest(token)]
  );
  return result.rows[0] ?? null;
}
export async function clearSession(request:NextRequest,response:NextResponse) {
  const token=request.cookies.get(COOKIE)?.value;
  if(token && /^[a-f0-9]{64}$/.test(token)) {
    await ensureSchema();
    await db.query("DELETE FROM control_sessions WHERE token_hash=$1",[digest(token)]);
  }
  response.cookies.set(COOKIE,"",{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict",path:"/",maxAge:0});
}
