import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { db, ensureSchema } from "@/lib/db";

export const runtime = "nodejs";
type Item = { productId: number; variantId?: number; quantity: number };
export async function POST(request: NextRequest) {
  let input: { fullName?: string; phone?: string; email?: string; fulfillment?: string; address?: string; note?: string; items?: Item[] };
  try { input = await request.json(); } catch { return NextResponse.json({error:"Invalid request."},{status:400}); }
  if (!input.fullName?.trim() || !input.phone?.trim() || !["pickup","delivery"].includes(input.fulfillment || "") ||
      (input.fulfillment === "delivery" && !input.address?.trim()) || !Array.isArray(input.items) || !input.items.length || input.items.length > 30) {
    return NextResponse.json({error:"Enter your contact details, fulfilment choice and valid cart items."},{status:400});
  }
  if (input.items.some(i => !Number.isInteger(i.productId) || !Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > 20)) {
    return NextResponse.json({error:"One or more cart quantities are invalid."},{status:400});
  }
  await ensureSchema();
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const customer = await client.query(
      "INSERT INTO customers(full_name,phone,email) VALUES($1,$2,$3) RETURNING id",
      [input.fullName.trim().slice(0,120),input.phone.trim().slice(0,40),input.email?.trim().slice(0,180) || null]
    );
    let subtotal = 0;
    const lines: Array<{productId:number;variantId:number|null;name:string;size:string|null;quantity:number;price:number}> = [];
    for (const item of input.items) {
      const result = await client.query(
        `SELECT p.id,p.name,p.price_kobo,v.id AS variant_id,v.size,v.stock
         FROM products p LEFT JOIN product_variants v ON v.product_id=p.id AND ($2::bigint IS NULL OR v.id=$2)
         WHERE p.id=$1 AND p.active=TRUE FOR UPDATE OF p`,
        [item.productId,item.variantId ?? null]
      );
      const row = result.rows[0];
      if (!row || (row.variant_id && row.stock < item.quantity) || (!row.variant_id && item.variantId)) throw new Error("STOCK");
      subtotal += Number(row.price_kobo) * item.quantity;
      lines.push({productId:Number(row.id),variantId:row.variant_id ? Number(row.variant_id) : null,name:row.name,size:row.size ?? null,quantity:item.quantity,price:Number(row.price_kobo)});
    }
    const orderNumber = "GT-" + randomUUID().replace(/-/g,"").slice(0,10).toUpperCase();
    const order = await client.query(
      `INSERT INTO orders(order_number,customer_id,fulfillment,delivery_address,subtotal_kobo,total_kobo,customer_note)
       VALUES($1,$2,$3,$4,$5,$5,$6) RETURNING id,order_number,status,payment_status,total_kobo,created_at`,
      [orderNumber,customer.rows[0].id,input.fulfillment,input.fulfillment==="delivery" ? input.address?.trim().slice(0,500) : null,subtotal,input.note?.trim().slice(0,500) || null]
    );
    for (const line of lines) {
      await client.query(
        "INSERT INTO order_items(order_id,product_id,variant_id,product_name,size,quantity,unit_price_kobo) VALUES($1,$2,$3,$4,$5,$6,$7)",
        [order.rows[0].id,line.productId,line.variantId,line.name,line.size,line.quantity,line.price]
      );
      if (line.variantId) await client.query("UPDATE product_variants SET stock=stock-$1 WHERE id=$2",[line.quantity,line.variantId]);
    }
    await client.query("COMMIT");
    return NextResponse.json({order:order.rows[0]}, {status:201});
  } catch (error) {
    await client.query("ROLLBACK");
    const message = error instanceof Error && error.message === "STOCK" ? "A selected item or size is unavailable. Refresh the catalogue and try again." : "We could not place your order. Please try again.";
    return NextResponse.json({error:message},{status:409});
  } finally { client.release(); }
}
