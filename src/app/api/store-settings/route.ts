import {NextResponse} from "next/server";
import {db,ensureSchema} from "@/lib/db";
export const runtime="nodejs";
export async function GET(){
 try{
  await ensureSchema();const r=await db.query("SELECT value FROM store_settings WHERE key='payments'");
  const s={bankName:"",accountName:"",accountNumber:"",deliveryFeeNaira:0,...(r.rows[0]?.value||{})};
  const deliveryFeeKobo=Math.round(Number(s.deliveryFeeNaira||0)*100);
  return NextResponse.json({bankTransferEnabled:Boolean(s.bankName&&s.accountName&&s.accountNumber),bankName:s.bankName,accountName:s.accountName,accountNumber:s.accountNumber,deliveryFeeNaira:Number(s.deliveryFeeNaira||0),deliveryFeeKobo});
 }catch{return NextResponse.json({error:"Store settings are temporarily unavailable."},{status:503});}
}
