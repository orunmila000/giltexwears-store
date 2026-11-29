import { NextRequest,NextResponse } from "next/server";
import { currentControlUser } from "@/lib/control-auth";
import { db,ensureSchema } from "@/lib/db";
export const runtime="nodejs";
type Context={params:Promise<{id:string}>};
export async function PATCH(request:NextRequest,{params}:Context){
 if(!await currentControlUser(request))return NextResponse.json({error:"Sign in required."},{status:401});
 const {id}=await params;
 if(!/^\d+$/.test(id))return NextResponse.json({error:"Invalid product."},{status:400});
 let b:{name?:string;slug?:string;category?:string;description?:string;priceNaira?:number;imageUrl?:string;active?:boolean;variants?:Array<{size:string;sku?:string;stock:number}>};
 try{b=await request.json();}catch{return NextResponse.json({error:"Invalid product update."},{status:400});}
 const name=b.name?.trim(),slug=b.slug?.trim().toLowerCase(),category=b.category?.trim(),price=Number(b.priceNaira);
 if(!name||!slug||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||!category||!Number.isFinite(price)||price<0||price>100000000||(b.imageUrl&&!/^https:\/\//i.test(b.imageUrl)))return NextResponse.json({error:"Enter a valid name, URL slug, category and price. Image files can be uploaded separately."},{status:400});
 if(b.variants&&(!Array.isArray(b.variants)||b.variants.length>30||b.variants.some(v=>!v.size?.trim()||!Number.isInteger(v.stock)||v.stock<0)))return NextResponse.json({error:"Check the size and stock entries."},{status:400});
 await ensureSchema();const client=await db.connect();
 try{await client.query("BEGIN");
 const p=await client.query("UPDATE products SET slug=$1,name=$2,category=$3,description=$4,price_kobo=$5,image_url=COALESCE($6,image_url),active=COALESCE($7,active),updated_at=NOW() WHERE id=$8 RETURNING id",[slug,name,category,b.description?.trim().slice(0,2000)||"",Math.round(price*100),b.imageUrl?.trim()||null,b.active??null,id]);
 if(!p.rowCount){await client.query("ROLLBACK");return NextResponse.json({error:"Product not found."},{status:404});}
 if(b.variants){
  await client.query("DELETE FROM product_variants WHERE product_id=$1",[id]);
  for(const v of b.variants)await client.query("INSERT INTO product_variants(product_id,size,sku,stock) VALUES($1,$2,$3,$4)",[id,v.size.trim(),v.sku?.trim()||null,v.stock]);
 }
 await client.query("COMMIT");return NextResponse.json({ok:true});
 }catch{await client.query("ROLLBACK");return NextResponse.json({error:"Could not update product. Check unique slug and SKU values."},{status:409});}finally{client.release();}
}
export async function DELETE(request:NextRequest,{params}:Context){
 if(!await currentControlUser(request))return NextResponse.json({error:"Sign in required."},{status:401});
 const {id}=await params;if(!/^\d+$/.test(id))return NextResponse.json({error:"Invalid product."},{status:400});
 await ensureSchema();
 const result=await db.query("UPDATE products SET active=FALSE,updated_at=NOW() WHERE id=$1 RETURNING id",[id]);
 return result.rowCount?NextResponse.json({ok:true}):NextResponse.json({error:"Product not found."},{status:404});
}
