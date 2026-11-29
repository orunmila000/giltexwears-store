import { NextRequest,NextResponse } from "next/server";
import { db,ensureSchema } from "@/lib/db";
export const runtime="nodejs";
export async function POST(request:NextRequest){
 let b:{orderNumber?:string;phone?:string};
 try{b=await request.json();}catch{return NextResponse.json({error:"Enter your order details."},{status:400});}
 const number=b.orderNumber?.trim().toUpperCase(),phone=b.phone?.replace(/\s+/g,"").trim();
 if(!number||!phone)return NextResponse.json({error:"Enter your order number and phone number."},{status:400});
 await ensureSchema();
 const result=await db.query(
  `SELECT o.order_number,o.status,o.payment_status,o.fulfillment,o.total_kobo,o.created_at,o.updated_at,
    c.full_name,COALESCE(json_agg(json_build_object('name',i.product_name,'size',i.size,'quantity',i.quantity)) FILTER(WHERE i.id IS NOT NULL),'[]') AS items,
    COALESCE((SELECT p.status FROM payment_records p WHERE p.order_id=o.id ORDER BY p.created_at DESC,p.id DESC LIMIT 1),'missing') AS receipt_status,
    EXISTS(SELECT 1 FROM payment_records p WHERE p.order_id=o.id AND p.proof_data IS NOT NULL) AS has_receipt
   FROM orders o JOIN customers c ON c.id=o.customer_id
   LEFT JOIN order_items i ON i.order_id=o.id
   WHERE UPPER(o.order_number)=$1 AND regexp_replace(c.phone,'[[:space:]]','','g')=$2
   GROUP BY o.id,c.id LIMIT 1`,[number,phone]
 );
 if(!result.rowCount)return NextResponse.json({error:"We could not find an order matching those details."},{status:404});
 const settingsResult=await db.query("SELECT value FROM store_settings WHERE key='payments'");
 const settings=settingsResult.rows[0]?.value||{};
 const bankTransferEnabled=Boolean(settings.bankName&&settings.accountName&&/^\\d{10}$/.test(String(settings.accountNumber||"")));
 return NextResponse.json({order:{...result.rows[0],transferDetails:bankTransferEnabled?{bankName:String(settings.bankName),accountName:String(settings.accountName),accountNumber:String(settings.accountNumber)}:null}});
}
