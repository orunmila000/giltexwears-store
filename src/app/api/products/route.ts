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
    // Normalize PostgreSQL BIGINT/BIGSERIAL values for the storefront's numeric ID types.
    const products = rows.map((product) => ({
      ...product,
      id: Number(product.id),
      price_kobo: Number(product.price_kobo),
      variants: (product.variants || []).map((variant: { id: string | number; stock: string | number; size: string }) => ({
        ...variant, id: Number(variant.id), stock: Number(variant.stock)
      })),
      images: (product.images || []).map((image: { id: string | number; url: string }) => ({
        ...image, id: Number(image.id)
      }))
    }));
    return NextResponse.json({ products });
  } catch {
    return NextResponse.json({ error: "The catalogue is temporarily unavailable." }, { status: 503 });
  }
}
