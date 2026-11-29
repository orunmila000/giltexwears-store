import {NextRequest,NextResponse} from "next/server";
import {currentControlUser} from "@/lib/control-auth";
import {db,ensureSchema} from "@/lib/db";
export const runtime="nodejs";
export async function GET(request:NextRequest,{params}:{params:Promise<{orderNumber:string}>}){
 if(!await currentControlUser(request))return NextResponse.json({error:"Sign in required."},{status:401});
 await ensureSchema();
 const {orderNumber}=await params;
 const result=await db.query(
  "SELECT p.proof_data,p.proof_content_type,p.proof_filename FROM payment_records p JOIN orders o ON o.id=p.order_id WHERE o.order_number=$1 AND p.proof_data IS NOT NULL ORDER BY p.created_at DESC,p.id DESC LIMIT 1",
  [decodeURIComponent(orderNumber)]
 );
 if(!result.rowCount)return NextResponse.json({error:"No receipt image found."},{status:404});
 const row=result.rows[0];
 return new NextResponse(row.proof_data,{headers:{"Content-Type":row.proof_content_type||"application/octet-stream","Content-Disposition":'inline; filename="'+String(row.proof_filename||"receipt").replace(/["\\\\]/g,"")+'"',"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}
