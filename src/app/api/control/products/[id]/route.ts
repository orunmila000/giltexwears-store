import { NextRequest, NextResponse } from "next/server";
import { currentControlUser } from "@/lib/control-auth";
import { db, ensureSchema } from "@/lib/db";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Context) {
  if (!await currentControlUser(request)) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ error: "Invalid product." }, { status: 400 });

  let b: { name?: string; slug?: string; category?: string; description?: string; priceNaira?: number; imageUrl?: string; active?: boolean; variants?: Array<{ size: string; sku?: string; stock: number }> };
  try { b = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid product update." }, { status: 400 }); }

  const name = b.name?.trim(), slug = b.slug?.trim().toLowerCase(), category = b.category?.trim(), price = Number(b.priceNaira);
  if (!name || name.length > 180 || !slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
      !category || category.length > 80 || !Number.isFinite(price) || price < 0 || price > 100000000 ||
      (b.description && b.description.length > 2000) || (b.imageUrl && !/^https:\/\//i.test(b.imageUrl))) {
    return NextResponse.json({ error: "Enter a valid name, URL slug, category, description and price." }, { status: 400 });
  }
  if (b.variants && (!Array.isArray(b.variants) || b.variants.length > 30 ||
      b.variants.some(v => !v.size?.trim() || v.size.length > 40 || !Number.isInteger(v.stock) || v.stock < 0 || v.stock > 1000000))) {
    return NextResponse.json({ error: "Check the size and stock entries." }, { status: 400 });
  }

  await ensureSchema();
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const saved = await client.query(
      "UPDATE products SET slug=$1,name=$2,category=$3,description=$4,price_kobo=$5,image_url=COALESCE($6,image_url),active=COALESCE($7,active),updated_at=NOW() WHERE id=$8 RETURNING id",
      [slug, name, category, b.description?.trim() || "", Math.round(price * 100), b.imageUrl?.trim() || null, b.active ?? null, id]
    );
    if (!saved.rowCount) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    if (b.variants) {
      const sizes = b.variants.map(v => v.size.trim());
      if (new Set(sizes.map(s => s.toLowerCase())).size !== sizes.length) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "Each size can only appear once." }, { status: 400 });
      }
      for (const v of b.variants) {
        await client.query(
          `INSERT INTO product_variants(product_id,size,sku,stock) VALUES($1,$2,$3,$4)
           ON CONFLICT(product_id,size) DO UPDATE SET sku=EXCLUDED.sku,stock=EXCLUDED.stock`,
          [id, v.size.trim(), v.sku?.trim() || null, v.stock]
        );
      }
      // Keep historical variants referenced by old orders, but make removed sizes unavailable.
      await client.query(
        `UPDATE product_variants v SET stock=0
         WHERE v.product_id=$1 AND NOT (v.size = ANY($2::text[]))
           AND EXISTS (SELECT 1 FROM order_items oi WHERE oi.variant_id=v.id)`,
        [id, sizes]
      );
      await client.query(
        `DELETE FROM product_variants v
         WHERE v.product_id=$1 AND NOT (v.size = ANY($2::text[]))
           AND NOT EXISTS (SELECT 1 FROM order_items oi WHERE oi.variant_id=v.id)`,
        [id, sizes]
      );
    }
    await client.query("COMMIT");
    return NextResponse.json({ ok: true });
  } catch {
    await client.query("ROLLBACK");
    return NextResponse.json({ error: "Could not update product. Check unique slug and SKU values." }, { status: 409 });
  } finally { client.release(); }
}

export async function DELETE(request: NextRequest, { params }: Context) {
  if (!await currentControlUser(request)) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ error: "Invalid product." }, { status: 400 });
  await ensureSchema();
  const result = await db.query("UPDATE products SET active=FALSE,updated_at=NOW() WHERE id=$1 RETURNING id", [id]);
  return result.rowCount ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Product not found." }, { status: 404 });
}
