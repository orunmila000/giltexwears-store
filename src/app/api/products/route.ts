import { NextResponse } from "next/server";
import { db, ensureSchema } from "@/lib/db";

export const runtime = "nodejs";
export async function GET() {
  try {
    await ensureSchema();
    const { rows } = await db.query(
      `SELECT p.id,p.slug,p.name,p.category,p.description,p.price_kobo,p.image_url,
        COALESCE(json_agg(DISTINCT jsonb_build_object('id',v.id,'size',v.size,'stock',v.stock)) FILTER (WHERE v.id IS NOT NULL),'[]') AS variants,
        COALESCE((SELECT json_agg(json_build_object('id',pi.id,'url','/api/products/'||p.id||'/images/'||pi.id) ORDER BY pi.sort_order,pi.id) FROM product_images pi WHERE pi.product_id=p.id),'[]') AS images
       FROM products p LEFT JOIN product_variants v ON v.product_id=p.id
       WHERE p.active=TRUE GROUP BY p.id ORDER BY p.created_at DESC`
    );
    return NextResponse.json({ products: rows });
  } catch {
    return NextResponse.json({ error: "The catalogue is temporarily unavailable." }, { status: 503 });
  }
}
