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
 if(!b.orderNumber||(!statuses.includes(b.status||"")&&!["verified","rejected"].includes(b.paymentStatus||""))|| (b.status&&b.paymentStatus))return NextResponse.json({error:"Choose one valid order or payment update."},{status:400});
 await ensureSchema();
 const client=await db.connect();
 try{
  await client.query("BEGIN");
  const found=await client.query("SELECT id,order_number,status,payment_status,fulfillment FROM orders WHERE order_number=$1 FOR UPDATE",[b.orderNumber]);
  if(!found.rowCount){await client.query("ROLLBACK");return NextResponse.json({error:"Order not found."},{status:404});}
  const order=found.rows[0];
  if(b.paymentStatus){
   if(order.status==="cancelled"||order.status==="completed"){await client.query("ROLLBACK");return NextResponse.json({error:"A cancelled or completed order cannot have its payment review changed."},{status:409});}
   if(b.paymentStatus==="verified"||b.paymentStatus==="rejected"){
    const proof=await client.query("SELECT id FROM payment_records WHERE order_id=$1 AND proof_data IS NOT NULL AND status='submitted' ORDER BY created_at DESC,id DESC LIMIT 1 FOR UPDATE",[order.id]);
    if(!proof.rowCount){await client.query("ROLLBACK");return NextResponse.json({error:"There is no newly submitted receipt to review for this order."},{status:409});}
    if(b.paymentStatus==="verified"){
     await client.query("UPDATE payment_records SET status='verified',verified_at=NOW() WHERE order_id=$1 AND status='submitted'",[order.id]);
     const updated=await client.query("UPDATE orders SET payment_status='verified',status='processing',updated_at=NOW() WHERE id=$1 RETURNING order_number,status,payment_status,fulfillment,updated_at",[order.id]);
     await client.query("COMMIT");
     return NextResponse.json({order:updated.rows[0]});
    }
    await client.query("UPDATE payment_records SET status='rejected' WHERE order_id=$1 AND status='submitted'",[order.id]);
   }
   const updated=await client.query("UPDATE orders SET payment_status=$2,updated_at=NOW() WHERE id=$1 RETURNING order_number,status,payment_status,fulfillment,updated_at",[order.id,b.paymentStatus]);
   await client.query("COMMIT");
   return NextResponse.json({order:updated.rows[0]});
  }
  const next=b.status!;
  if(next!==order.status){
   const allowed:Record<string,string[]>={pending:["confirmed","cancelled"],confirmed:["processing","cancelled"],processing:[order.fulfillment==="delivery"?"out_for_delivery":"ready_for_pickup","cancelled"],ready_for_pickup:["completed"],out_for_delivery:["completed"],completed:[],cancelled:[]};
   if(!allowed[order.status]?.includes(next)){await client.query("ROLLBACK");return NextResponse.json({error:"That order-stage change is not allowed. Move the order through its fulfilment stages in sequence."},{status:409});}
   if(["confirmed","processing","ready_for_pickup","out_for_delivery","completed"].includes(next)&&order.payment_status!=="verified"){await client.query("ROLLBACK");return NextResponse.json({error:"Verify the customer's submitted payment receipt before moving this order into fulfilment."},{status:409});}
   if((next==="ready_for_pickup"&&order.fulfillment!=="pickup")||(next==="out_for_delivery"&&order.fulfillment!=="delivery")){await client.query("ROLLBACK");return NextResponse.json({error:"This fulfilment stage does not match the customer's pickup or delivery choice."},{status:409});}
  }
  const updated=await client.query("UPDATE orders SET status=$2,updated_at=NOW() WHERE id=$1 RETURNING order_number,status,payment_status,fulfillment,updated_at",[order.id,next]);
  await client.query("COMMIT");
  return NextResponse.json({order:updated.rows[0]});
 }catch(error){
  await client.query("ROLLBACK");
  return NextResponse.json({error:"The order could not be updated. Please try again."},{status:500});
 }finally{client.release();}
}
