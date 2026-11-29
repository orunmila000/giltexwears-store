import { NextRequest,NextResponse } from "next/server";
import { db,ensureSchema } from "@/lib/db";
export const runtime="nodejs";
const MAX_RECEIPT_BYTES=5*1024*1024;
const ALLOWED_TYPES=new Set(["image/jpeg","image/png","image/webp"]);
export async function POST(request:NextRequest){
 let form:FormData;
 try{form=await request.formData();}catch{return NextResponse.json({error:"Choose a receipt image and try again."},{status:400});}
 const orderNumber=String(form.get("orderNumber")||"").trim().toUpperCase();
 const phone=String(form.get("phone")||"").replace(/\s+/g,"").trim();
 const file=form.get("receipt");
 if(!orderNumber||!phone||!(file instanceof File))return NextResponse.json({error:"Enter your order number and checkout phone number, then choose the transfer receipt image."},{status:400});
 if(!ALLOWED_TYPES.has(file.type))return NextResponse.json({error:"Upload a JPG, PNG or WEBP receipt image."},{status:400});
 if(file.size<1||file.size>MAX_RECEIPT_BYTES)return NextResponse.json({error:"Receipt images must be 5 MB or smaller."},{status:400});
 const bytes=Buffer.from(await file.arrayBuffer());
 await ensureSchema();const client=await db.connect();
 try{
  await client.query("BEGIN");
  const order=await client.query(
   "SELECT o.id,o.payment_status FROM orders o JOIN customers c ON c.id=o.customer_id WHERE UPPER(o.order_number)=$1 AND regexp_replace(c.phone,'[[:space:]]','','g')=$2 FOR UPDATE OF o",
   [orderNumber,phone]
  );
  if(!order.rowCount){await client.query("ROLLBACK");return NextResponse.json({error:"We could not match that order number and phone number."},{status:404});}
  if(order.rows[0].payment_status==="verified"){await client.query("ROLLBACK");return NextResponse.json({error:"This payment has already been verified."},{status:409});}
  await client.query(
   "INSERT INTO payment_records(order_id,method,reference,proof_url,proof_data,proof_content_type,proof_filename,status) VALUES($1,'bank_transfer',NULL,NULL,$2,$3,$4,'submitted')",
   [order.rows[0].id,bytes,file.type,file.name.slice(0,180)]
  );
  await client.query("UPDATE orders SET payment_status='submitted',updated_at=NOW() WHERE id=$1",[order.rows[0].id]);
  await client.query("COMMIT");
  return NextResponse.json({ok:true,message:"Receipt received. Your payment is under review. We will update your order after verification."},{status:201});
 }catch{
  await client.query("ROLLBACK");
  return NextResponse.json({error:"We could not save the receipt. Please try again."},{status:500});
 }finally{client.release();}
}
