import { NextRequest,NextResponse } from "next/server";
import { currentControlUser } from "@/lib/control-auth";
import { db,ensureSchema } from "@/lib/db";
export const runtime="nodejs";
const statuses=["pending","confirmed","processing","ready_for_pickup","out_for_delivery","completed","cancelled"];
export async function GET(request:NextRequest){
 if(!await currentControlUser(request))return NextResponse.json({error:"Sign in required."},{status:401});
 await ensureSchema();
 const result=await db.query(`SELECT o.*,c.full_name,c.phone,c.email,COALESCE(json_agg(json_build_object('name',i.product_name,'size',i.size,'quantity',i.quantity,'unitPriceKobo',i.unit_price_kobo)) FILTER(WHERE i.id IS NOT NULL),'[]') AS items,EXISTS(SELECT 1 FROM payment_records p WHERE p.order_id=o.id AND p.proof_data IS NOT NULL) AS has_receipt FROM orders o LEFT JOIN customers c ON c.id=o.customer_id LEFT JOIN order_items i ON i.order_id=o.id GROUP BY o.id,c.id ORDER BY o.created_at DESC LIMIT 100`);
 return NextResponse.json({orders:result.rows});
}
export async function PATCH(request:NextRequest){
 if(!await currentControlUser(request))return NextResponse.json({error:"Sign in required."},{status:401});
 let b:{orderNumber?:string;status?:string;paymentStatus?:string};
 try{b=await request.json();}catch{return NextResponse.json({error:"Invalid update."},{status:400});}
 if(!b.orderNumber||(!statuses.includes(b.status||"")&&!["submitted","verified","rejected"].includes(b.paymentStatus||"")))return NextResponse.json({error:"Choose a valid order or payment status."},{status:400});
 await ensureSchema();
 const autoFulfilment=b.paymentStatus==="verified"&&!b.status;
 const result=await db.query("UPDATE orders SET status=CASE WHEN $4 THEN CASE WHEN fulfillment='delivery' THEN 'out_for_delivery' ELSE 'ready_for_pickup' END ELSE COALESCE($2,status) END,payment_status=COALESCE($3,payment_status),updated_at=NOW() WHERE order_number=$1 RETURNING order_number,status,payment_status",[b.orderNumber,b.status||null,b.paymentStatus||null,autoFulfilment]);
 if(!result.rowCount)return NextResponse.json({error:"Order not found."},{status:404});
 if(b.paymentStatus==="verified")await db.query("UPDATE payment_records SET status='verified',verified_at=NOW() WHERE order_id=(SELECT id FROM orders WHERE order_number=$1)",[b.orderNumber]);
 if(b.paymentStatus==="rejected")await db.query("UPDATE payment_records SET status='rejected' WHERE order_id=(SELECT id FROM orders WHERE order_number=$1)",[b.orderNumber]);
 return NextResponse.json({order:result.rows[0]});
}
