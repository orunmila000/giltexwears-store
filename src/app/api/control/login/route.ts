import { NextRequest,NextResponse } from "next/server";
import { db,ensureSchema } from "@/lib/db";
import { issueSession,verifyPassword } from "@/lib/control-auth";
export const runtime="nodejs";
export async function POST(request:NextRequest) {
  let body:{email?:string;password?:string};
  try{body=await request.json();}catch{return NextResponse.json({error:"Invalid sign-in request."},{status:400});}
  if(!body.email||!body.password||body.password.length>128) return NextResponse.json({error:"Enter your email and password."},{status:400});
  try {
    await ensureSchema();
    const result=await db.query("SELECT id,email,password_hash FROM control_users WHERE email=$1 AND active=TRUE LIMIT 1",[body.email.trim().toLowerCase()]);
    const user=result.rows[0];
    if(!user){
      const count=await db.query("SELECT COUNT(*)::int AS count FROM control_users");
      if(count.rows[0].count===0)return NextResponse.json({error:"The private account has not been created yet. Complete the secure first-time setup before signing in."},{status:409});
      return NextResponse.json({error:"Email or password is incorrect."},{status:401});
    }
    if(!(await verifyPassword(body.password,user.password_hash))) return NextResponse.json({error:"Email or password is incorrect."},{status:401});
    const response=NextResponse.json({ok:true,user:{id:user.id,email:user.email}});
    await issueSession(Number(user.id),response);
    return response;
  } catch (error) {
    console.error("Control Centre sign-in unavailable:", error);
    return NextResponse.json({error:"The Control Centre database is not connected yet. Your password has not been checked. Please complete the store database setup first."},{status:503});
  }
}
