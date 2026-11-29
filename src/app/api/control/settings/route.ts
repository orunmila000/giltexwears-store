import {NextRequest,NextResponse} from "next/server";
import {currentControlUser} from "@/lib/control-auth";
import {db,ensureSchema} from "@/lib/db";
export const runtime="nodejs";
const defaults={bankName:"",accountName:"",accountNumber:"",deliveryFeeNaira:0};
export async function GET(request:NextRequest){
 if(!await currentControlUser(request))return NextResponse.json({error:"Sign in required."},{status:401});
 await ensureSchema();const r=await db.query("SELECT value FROM store_settings WHERE key='payments'");
 return NextResponse.json({settings:{...defaults,...(r.rows[0]?.value||{})}});
}
export async function PATCH(request:NextRequest){
 if(!await currentControlUser(request))return NextResponse.json({error:"Sign in required."},{status:401});
 let b:Record<string,unknown>;try{b=await request.json();}catch{return NextResponse.json({error:"Invalid settings."},{status:400});}
 const bankName=String(b.bankName||"").trim().slice(0,100),accountName=String(b.accountName||"").trim().slice(0,120),accountNumber=String(b.accountNumber||"").replace(/\D/g,""),deliveryFeeNaira=Number(b.deliveryFeeNaira);
 if(!Number.isFinite(deliveryFeeNaira)||deliveryFeeNaira<0||deliveryFeeNaira>1000000)return NextResponse.json({error:"Enter a valid delivery fee."},{status:400});
 const anyBank=bankName||accountName||accountNumber;
 if(anyBank&&(!bankName||!accountName||!/^\d{10}$/.test(accountNumber)))return NextResponse.json({error:"Enter the bank name, account name and a valid 10-digit account number together."},{status:400});
 const settings={bankName,accountName,accountNumber,deliveryFeeNaira};
 await ensureSchema();await db.query("INSERT INTO store_settings(key,value) VALUES('payments',$1::jsonb) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value",[JSON.stringify(settings)]);
 return NextResponse.json({ok:true,settings});
}
