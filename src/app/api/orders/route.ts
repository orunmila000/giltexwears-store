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
      const productResult = await client.query(
        "SELECT id,name,price_kobo FROM products WHERE id=$1 AND active=TRUE FOR UPDATE",
        [item.productId]
      );
      const product = productResult.rows[0];
      if (!product) throw new Error("STOCK");
      let variantId:number|null=null;
      let size:string|null=null;
      if (item.variantId) {
        const variantResult = await client.query(
          "SELECT id,size,stock FROM product_variants WHERE id=$1 AND product_id=$2 FOR UPDATE",
          [item.variantId,item.productId]
        );
        const variant=variantResult.rows[0];
        if (!variant || Number(variant.stock)<item.quantity) throw new Error("STOCK");
        variantId=Number(variant.id); size=variant.size;
      } else {
        const variants=await client.query("SELECT COUNT(*)::int AS count FROM product_variants WHERE product_id=$1",[item.productId]);
        if (variants.rows[0].count>0) throw new Error("STOCK");
      }
      subtotal += Number(product.price_kobo) * item.quantity;
      lines.push({productId:Number(product.id),variantId,name:product.name,size,quantity:item.quantity,price:Number(product.price_kobo)});
    }
    const settingsResult=await client.query("SELECT value FROM store_settings WHERE key='payments'");
    const deliveryFee=input.fulfillment==="delivery"?Math.round(Math.max(0,Number(settingsResult.rows[0]?.value?.deliveryFeeNaira||0))*100):0;
    const orderTotal=subtotal+deliveryFee;
    const orderNumber = "GT-" + randomUUID().replace(/-/g,"").slice(0,10).toUpperCase();
    const order = await client.query(
      `INSERT INTO orders(order_number,customer_id,fulfillment,delivery_address,subtotal_kobo,delivery_fee_kobo,total_kobo,customer_note)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,order_number,status,payment_status,total_kobo,delivery_fee_kobo,created_at`,
      [orderNumber,customer.rows[0].id,input.fulfillment,input.fulfillment==="delivery" ? input.address?.trim().slice(0,500) : null,subtotal,deliveryFee,orderTotal,input.note?.trim().slice(0,500) || null]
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
