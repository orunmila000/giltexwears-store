import { NextRequest,NextResponse } from "next/server";
import { currentControlUser } from "@/lib/control-auth";
import { db,ensureSchema } from "@/lib/db";
export const runtime="nodejs";
export async function GET(request:NextRequest){
 if(!await currentControlUser(request))return NextResponse.json({error:"Sign in required."},{status:401});
 await ensureSchema();
 const result=await db.query(`SELECT p.*,COALESCE(json_agg(DISTINCT jsonb_build_object('id',v.id,'size',v.size,'sku',v.sku,'stock',v.stock)) FILTER(WHERE v.id IS NOT NULL),'[]') AS variants,
  COALESCE((SELECT json_agg(json_build_object('id',pi.id,'url','/api/products/'||p.id||'/images/'||pi.id) ORDER BY pi.sort_order,pi.id) FROM product_images pi WHERE pi.product_id=p.id),'[]') AS images
  FROM products p LEFT JOIN product_variants v ON v.product_id=p.id GROUP BY p.id ORDER BY p.created_at DESC`);
 return NextResponse.json({products:result.rows});
}
export async function POST(request:NextRequest){
 if(!await currentControlUser(request))return NextResponse.json({error:"Sign in required."},{status:401});
 let b:{name?:string;slug?:string;category?:string;description?:string;priceNaira?:number;imageUrl?:string;active?:boolean;variants?:Array<{size:string;sku?:string;stock:number}>};
 try{b=await request.json();}catch{return NextResponse.json({error:"Invalid product."},{status:400});}
 const name=b.name?.trim(),slug=b.slug?.trim().toLowerCase(),category=b.category?.trim(),price=Number(b.priceNaira);
 if(!name||!slug||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||!category||!Number.isFinite(price)||price<0||price>100000000||(b.imageUrl&&!/^https:\/\//i.test(b.imageUrl)))return NextResponse.json({error:"Enter a valid name, URL slug, category and price. Image files can be uploaded after saving."},{status:400});
 if(b.variants&&(!Array.isArray(b.variants)||b.variants.length>30||b.variants.some(v=>!v.size?.trim()||!Number.isInteger(v.stock)||v.stock<0)))return NextResponse.json({error:"Check the size and stock entries."},{status:400});
 await ensureSchema();const client=await db.connect();
 try{await client.query("BEGIN");
  const p=await client.query("INSERT INTO products(slug,name,category,description,price_kobo,image_url,active) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id",[slug,name,category,b.description?.trim().slice(0,2000)||"",Math.round(price*100),b.imageUrl?.trim()||null,b.active??true]);
  for(const v of b.variants||[])await client.query("INSERT INTO product_variants(product_id,size,sku,stock) VALUES($1,$2,$3,$4)",[p.rows[0].id,v.size.trim(),v.sku?.trim()||null,v.stock]);
  await client.query("COMMIT");return NextResponse.json({ok:true,id:p.rows[0].id},{status:201});
 }catch{await client.query("ROLLBACK");return NextResponse.json({error:"Could not save product. Check that its slug and SKUs are unique."},{status:409});}finally{client.release();}
}
