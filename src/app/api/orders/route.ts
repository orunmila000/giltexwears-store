import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { db, ensureSchema } from "@/lib/db";

export const runtime = "nodejs";
type Item = { productId: number; variantId?: number | null; quantity: number };

export async function POST(request: NextRequest) {
  let input: { fullName?: string; phone?: string; email?: string; fulfillment?: string; address?: string; note?: string; items?: Item[] };
  try { input = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }

  const fullName = input.fullName?.trim() || "";
  const phone = input.phone?.trim() || "";
  const email = input.email?.trim() || "";
  const address = input.address?.trim() || "";
  const note = input.note?.trim() || "";
  if (!fullName || fullName.length > 120 || !phone || phone.length > 40 ||
      (email && (email.length > 180 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) ||
      !["pickup", "delivery"].includes(input.fulfillment || "") ||
      (input.fulfillment === "delivery" && (!address || address.length > 500)) ||
      note.length > 500 || !Array.isArray(input.items) || !input.items.length || input.items.length > 30) {
    return NextResponse.json({ error: "Check your contact details, delivery information and cart items." }, { status: 400 });
  }

  // Merge duplicate cart rows before checking stock, so one size cannot be oversold twice.
  const merged = new Map<string, { productId: number; variantId: number | null; quantity: number }>();
  for (const raw of input.items) {
    // PostgreSQL BIGSERIAL values are commonly serialized as strings by node-postgres.
    // Accept safe positive integer IDs in either numeric or digit-string form.
    const productId = typeof raw?.productId === "number"
      ? raw.productId
      : typeof raw?.productId === "string" && /^\\d+$/.test(raw.productId)
        ? Number(raw.productId) : NaN;
    const variantId = raw?.variantId == null
      ? null
      : typeof raw.variantId === "number"
        ? raw.variantId
        : typeof raw.variantId === "string" && /^\\d+$/.test(raw.variantId)
          ? Number(raw.variantId) : NaN;
    if (!raw || !Number.isSafeInteger(productId) || productId < 1 ||
        !Number.isSafeInteger(raw.quantity) || raw.quantity < 1 || raw.quantity > 20 ||
        (variantId !== null && (!Number.isSafeInteger(variantId) || variantId < 1))) {
      return NextResponse.json({ error: "One or more cart items or quantities are invalid." }, { status: 400 });
    }
    const key = productId + ":" + (variantId ?? "none");
    const quantity = (merged.get(key)?.quantity || 0) + raw.quantity;
    if (quantity > 20) return NextResponse.json({ error: "A single item cannot exceed 20 units per order." }, { status: 400 });
    merged.set(key, { productId, variantId, quantity });
  }

  await ensureSchema();
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const customer = await client.query(
      "INSERT INTO customers(full_name,phone,email) VALUES($1,$2,$3) RETURNING id",
      [fullName, phone, email || null]
    );
    let subtotal = 0;
    const lines: Array<{ productId: number; variantId: number | null; name: string; size: string | null; quantity: number; price: number }> = [];

    for (const item of merged.values()) {
      const productResult = await client.query(
        "SELECT id,name,price_kobo FROM products WHERE id=$1 AND active=TRUE FOR UPDATE",
        [item.productId]
      );
      const product = productResult.rows[0];
      if (!product) throw new Error("STOCK");

      let size: string | null = null;
      if (item.variantId !== null) {
        const variantResult = await client.query(
          "SELECT id,size,stock FROM product_variants WHERE id=$1 AND product_id=$2 FOR UPDATE",
          [item.variantId, item.productId]
        );
        const variant = variantResult.rows[0];
        if (!variant || Number(variant.stock) < item.quantity) throw new Error("STOCK");
        size = variant.size;
        // Decrement within the transaction; a later failure rolls this back.
        await client.query("UPDATE product_variants SET stock=stock-$1 WHERE id=$2", [item.quantity, item.variantId]);
      } else {
        const variants = await client.query("SELECT COUNT(*)::int AS count FROM product_variants WHERE product_id=$1", [item.productId]);
        if (variants.rows[0].count > 0) throw new Error("STOCK");
      }

      const price = Number(product.price_kobo);
      if (!Number.isSafeInteger(price) || price < 0) throw new Error("STOCK");
      subtotal += price * item.quantity;
      if (!Number.isSafeInteger(subtotal)) throw new Error("STOCK");
      lines.push({ productId: Number(product.id), variantId: item.variantId, name: product.name, size, quantity: item.quantity, price });
    }

    const settingsResult = await client.query("SELECT value FROM store_settings WHERE key='payments'");
    const rawDeliveryFee = Number(settingsResult.rows[0]?.value?.deliveryFeeNaira ?? 0);
    const deliveryFee = input.fulfillment === "delivery" && Number.isFinite(rawDeliveryFee)
      ? Math.round(Math.max(0, Math.min(rawDeliveryFee, 1000000)) * 100) : 0;
    const orderTotal = subtotal + deliveryFee;
    if (!Number.isSafeInteger(orderTotal)) throw new Error("STOCK");
    // The minimum applies to merchandise subtotal, not delivery charges.
    if (subtotal < 2_000_000) throw new Error("MINIMUM_ORDER");

    const orderNumber = "GT-" + randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
    const order = await client.query(
      `INSERT INTO orders(order_number,customer_id,fulfillment,delivery_address,subtotal_kobo,delivery_fee_kobo,total_kobo,customer_note)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,order_number,status,payment_status,total_kobo,delivery_fee_kobo,created_at`,
      [orderNumber, customer.rows[0].id, input.fulfillment, input.fulfillment === "delivery" ? address : null, subtotal, deliveryFee, orderTotal, note || null]
    );
    for (const line of lines) {
      await client.query(
        "INSERT INTO order_items(order_id,product_id,variant_id,product_name,size,quantity,unit_price_kobo) VALUES($1,$2,$3,$4,$5,$6,$7)",
        [order.rows[0].id, line.productId, line.variantId, line.name, line.size, line.quantity, line.price]
      );
    }
    await client.query("COMMIT");
    return NextResponse.json({ order: order.rows[0] }, { status: 201 });
  } catch (error) {
    await client.query("ROLLBACK");
    const isMinimumOrder = error instanceof Error && error.message === "MINIMUM_ORDER";
    const message = isMinimumOrder
      ? "The minimum order value is ₦20,000 before delivery. Add more items to continue."
      : error instanceof Error && error.message === "STOCK"
        ? "A selected item or size is unavailable. Refresh the catalogue and try again."
        : "We could not place your order. Please try again.";
    return NextResponse.json({ error: message }, { status: isMinimumOrder ? 400 : 409 });
  } finally { client.release(); }
}
