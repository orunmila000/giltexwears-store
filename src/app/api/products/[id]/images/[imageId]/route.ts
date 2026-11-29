import { NextResponse } from "next/server";
import { db,ensureSchema } from "@/lib/db";
export const runtime="nodejs";
type Context={params:Promise<{id:string;imageId:string}>};
export async function GET(_request:Request,{params}:Context){
 const {id,imageId}=await params;
 if(!/^\\d+$/.test(id)||!/^\\d+$/.test(imageId))return NextResponse.json({error:"Image not found."},{status:404});
 try{
  await ensureSchema();
  const result=await db.query("SELECT pi.content_type,pi.image_data FROM product_images pi JOIN products p ON p.id=pi.product_id WHERE pi.id=$1 AND pi.product_id=$2 AND p.active=TRUE",[imageId,id]);
  if(!result.rowCount)return NextResponse.json({error:"Image not found."},{status:404});
  const row=result.rows[0];const bytes=Buffer.isBuffer(row.image_data)?row.image_data:Buffer.from(row.image_data);
  return new NextResponse(new Uint8Array(bytes),{headers:{"Content-Type":row.content_type,"Cache-Control":"public, max-age=31536000, immutable","X-Content-Type-Options":"nosniff"}});
 }catch{return NextResponse.json({error:"Image unavailable."},{status:503});}
}
