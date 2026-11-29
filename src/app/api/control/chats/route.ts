import { NextRequest,NextResponse } from "next/server";
import { currentControlUser } from "@/lib/control-auth";
import { db,ensureSchema } from "@/lib/db";
export const runtime="nodejs";
export async function GET(request:NextRequest){
 if(!await currentControlUser(request))return NextResponse.json({error:"Sign in required."},{status:401});
 await ensureSchema();
 const threadId=request.nextUrl.searchParams.get("threadId");
 if(threadId){
  const messages=await db.query("SELECT id,sender,body,created_at FROM chat_messages WHERE thread_id=$1 ORDER BY id ASC LIMIT 200",[threadId]);
  return NextResponse.json({messages:messages.rows});
 }
 const result=await db.query(`SELECT t.id,t.customer_name,t.order_number,t.status,t.created_at,t.updated_at,
  (SELECT body FROM chat_messages m WHERE m.thread_id=t.id ORDER BY m.id DESC LIMIT 1) AS last_message
  FROM chat_threads t ORDER BY t.updated_at DESC LIMIT 100`);
 return NextResponse.json({chats:result.rows});
}
export async function POST(request:NextRequest){
 if(!await currentControlUser(request))return NextResponse.json({error:"Sign in required."},{status:401});
 let b:{threadId?:string;message?:string;close?:boolean};
 try{b=await request.json();}catch{return NextResponse.json({error:"Invalid reply."},{status:400});}
 await ensureSchema();
 if(b.close){const c=await db.query("UPDATE chat_threads SET status='closed',updated_at=NOW() WHERE id=$1 RETURNING id",[b.threadId]);return NextResponse.json({ok:!!c.rowCount});}
 const message=b.message?.trim();
 if(!b.threadId||!message||message.length>2000)return NextResponse.json({error:"Enter a reply up to 2,000 characters."},{status:400});
 const client=await db.connect();
 try{await client.query("BEGIN");await client.query("INSERT INTO chat_messages(thread_id,sender,body) VALUES($1,'staff',$2)",[b.threadId,message]);await client.query("UPDATE chat_threads SET updated_at=NOW(),status='open' WHERE id=$1",[b.threadId]);await client.query("COMMIT");return NextResponse.json({ok:true},{status:201});}
 catch{await client.query("ROLLBACK");return NextResponse.json({error:"Could not send reply."},{status:404});}finally{client.release();}
}
