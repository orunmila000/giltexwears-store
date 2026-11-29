import { NextRequest,NextResponse } from "next/server";
import { db,ensureSchema } from "@/lib/db";
export const runtime="nodejs";
export async function POST(request:NextRequest){
 let b:{orderNumber?:string;reference?:string;proofUrl?:string};
 try{b=await request.json();}catch{return NextResponse.json({error:"Invalid payment submission."},{status:400});}
 if(!b.orderNumber?.trim()||!b.reference?.trim())return NextResponse.json({error:"Enter your order number and bank transfer reference."},{status:400});
 if(b.proofUrl&&!/^https:\/\//i.test(b.proofUrl))return NextResponse.json({error:"Payment evidence must use a secure link."},{status:400});
 await ensureSchema();const client=await db.connect();
 try{await client.query("BEGIN");
  const order=await client.query("SELECT id,payment_status FROM orders WHERE order_number=$1 FOR UPDATE",[b.orderNumber.trim()]);
  if(!order.rowCount){await client.query("ROLLBACK");return NextResponse.json({error:"Order not found."},{status:404});}
  if(order.rows[0].payment_status==="verified"){await client.query("ROLLBACK");return NextResponse.json({error:"This order is already marked as paid."},{status:409});}
  await client.query("INSERT INTO payment_records(order_id,method,reference,proof_url,status) VALUES($1,'bank_transfer',$2,$3,'submitted')",[order.rows[0].id,b.reference.trim().slice(0,120),b.proofUrl||null]);
  await client.query("UPDATE orders SET payment_status='submitted',updated_at=NOW() WHERE id=$1",[order.rows[0].id]);
  await client.query("COMMIT");return NextResponse.json({ok:true,message:"Payment details submitted for manual verification. Your order is not marked as paid yet."},{status:201});
 }catch{await client.query("ROLLBACK");return NextResponse.json({error:"Could not submit payment details."},{status:500});}finally{client.release();}
}
