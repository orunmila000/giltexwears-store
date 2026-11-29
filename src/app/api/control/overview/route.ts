import { NextRequest,NextResponse } from "next/server";
import { currentControlUser } from "@/lib/control-auth";
import { db } from "@/lib/db";
export const runtime="nodejs";
export async function GET(request:NextRequest) {
  const user=await currentControlUser(request);
  if(!user) return NextResponse.json({error:"Sign in required."},{status:401});
  const [orders,products,chats,payments]=await Promise.all([
    db.query("SELECT COUNT(*)::int AS count FROM orders"),
    db.query("SELECT COUNT(*)::int AS count FROM products WHERE active=TRUE"),
    db.query("SELECT COUNT(*)::int AS count FROM chat_threads WHERE status='open'"),
    db.query("SELECT COUNT(*)::int AS count FROM orders WHERE payment_status='submitted'")
  ]);
  const latest=await db.query(
    `SELECT o.order_number,o.status,o.payment_status,o.total_kobo,o.created_at,c.full_name,c.phone
     FROM orders o LEFT JOIN customers c ON c.id=o.customer_id ORDER BY o.created_at DESC LIMIT 12`
  );
  return NextResponse.json({counts:{orders:orders.rows[0].count,products:products.rows[0].count,openChats:chats.rows[0].count,paymentsToReview:payments.rows[0].count},latestOrders:latest.rows});
}
