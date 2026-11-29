import { NextRequest,NextResponse } from "next/server";
import { currentControlUser } from "@/lib/control-auth";
import { db,ensureSchema } from "@/lib/db";
export const runtime="nodejs";
type Context={params:Promise<{id:string}>};
const allowed=new Set(["image/jpeg","image/png","image/webp","image/avif"]);
export async function POST(request:NextRequest,{params}:Context){
 if(!await currentControlUser(request))return NextResponse.json({error:"Sign in required."},{status:401});
 const {id}=await params;if(!/^\\d+$/.test(id))return NextResponse.json({error:"Invalid product."},{status:400});
 let form:FormData;try{form=await request.formData();}catch{return NextResponse.json({error:"Choose valid image files."},{status:400});}
 const files=form.getAll("images").filter((v):v is File=>v instanceof File);
 if(!files.length||files.length>8)return NextResponse.json({error:"Upload between 1 and 8 photos for each product."},{status:400});
 if(files.some(f=>!allowed.has(f.type)||f.size<1||f.size>3*1024*1024)||files.reduce((n,f)=>n+f.size,0)>16*1024*1024)
  return NextResponse.json({error:"Use JPG, PNG, WEBP or AVIF photos. Each photo must be 3 MB or smaller and the total upload 16 MB or less."},{status:400});
 await ensureSchema();const client=await db.connect();
 try{
  await client.query("BEGIN");
  const exists=await client.query("SELECT id FROM products WHERE id=$1 AND active=TRUE FOR UPDATE",[id]);
  if(!exists.rowCount){await client.query("ROLLBACK");return NextResponse.json({error:"Product not found."},{status:404});}
  const count=await client.query("SELECT COUNT(*)::int AS count FROM product_images WHERE product_id=$1",[id]);
  if(count.rows[0].count+files.length>8){await client.query("ROLLBACK");return NextResponse.json({error:"A product can have up to 8 photos."},{status:400});}
  for(let i=0;i<files.length;i++){
   const file=files[i];const bytes=Buffer.from(await file.arrayBuffer());
   await client.query("INSERT INTO product_images(product_id,content_type,image_data,alt_text,sort_order) VALUES($1,$2,$3,$4,$5)",[id,file.type,bytes,file.name.slice(0,180),count.rows[0].count+i]);
  }
  await client.query("COMMIT");
  return NextResponse.json({ok:true,uploaded:files.length},{status:201});
 }catch(error){await client.query("ROLLBACK");console.error("Product photo upload failed:",error);return NextResponse.json({error:"Photos could not be saved. Please retry."},{status:500});}
 finally{client.release();}
}
