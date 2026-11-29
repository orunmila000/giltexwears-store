import { NextRequest,NextResponse } from "next/server";
import { currentControlUser,clearSession } from "@/lib/control-auth";
export const runtime="nodejs";
export async function GET(request:NextRequest) {
  const user=await currentControlUser(request);
  return NextResponse.json({authenticated:!!user,user:user??null},{status:user?200:401});
}
export async function DELETE(request:NextRequest) {
  const response=NextResponse.json({ok:true});
  await clearSession(request,response);
  return response;
}
