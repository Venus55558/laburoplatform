import { NextResponse } from "next/server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
async function authorize(request:Request){
 const token=request.headers.get("authorization")?.replace(/^Bearer\s+/i,"");
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,service=process.env.SUPABASE_SERVICE_ROLE_KEY;
 const admins=(process.env.LABURO_ADMIN_EMAILS||"").split(",").map(x=>x.trim().toLowerCase()).filter(Boolean);
 if(!token||!url||!anon||!service||!admins.length)return {error:NextResponse.json({error:"Panel no configurado o sesión ausente."},{status:503})};
 const auth=await fetch(url+"/auth/v1/user",{headers:{apikey:anon,Authorization:"Bearer "+token},cache:"no-store"});
 if(!auth.ok)return {error:NextResponse.json({error:"Iniciá sesión nuevamente."},{status:401})};
 const user=await auth.json();
 if(!user?.id||!admins.includes(String(user.email||"").toLowerCase()))return {error:NextResponse.json({error:"No tenés permisos de moderación."},{status:403})};
 return {url,service,email:String(user.email).toLowerCase()};
}
async function rest(url:string,service:string,path:string,init:RequestInit={}){
 return fetch(url+"/rest/v1/"+path,{...init,headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json",...(init.headers||{})},cache:"no-store"});
}
export async function GET(request:Request){
 try{
  const auth=await authorize(request);if("error" in auth)return auth.error;
  const response=await rest(auth.url,auth.service,"chat_message_reports?select=id,message_id,conversation_id,reporter_id,reason,details,status,created_at,updated_at&order=created_at.desc&limit=250");
  const data=await response.json();if(!response.ok)return NextResponse.json({error:"No se pudieron cargar las denuncias de chat."},{status:502});
  return NextResponse.json({reports:data});
 }catch{return NextResponse.json({error:"Error interno al cargar denuncias."},{status:500});}
}
export async function POST(request:Request){
 try{
  const auth=await authorize(request);if("error" in auth)return auth.error;
  const body=await request.json().catch(()=>({}));const id=String(body?.reportId||"");
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return NextResponse.json({error:"Denuncia inválida."},{status:400});
  const reportRes=await rest(auth.url,auth.service,"chat_message_reports?select=id,conversation_id,message_id,reason,details,status,created_at&id=eq."+id);
  const reports=await reportRes.json();if(!reportRes.ok||!reports.length)return NextResponse.json({error:"No se encontró la denuncia."},{status:404});
  const report=reports[0];
  const audit=await rest(auth.url,auth.service,"chat_moderation_audit",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({report_id:id,admin_email:auth.email,action:"opened_reported_conversation"})});
  if(!audit.ok)return NextResponse.json({error:"No se pudo registrar el acceso de moderación. No se abrió la conversación."},{status:502});
  const messagesRes=await rest(auth.url,auth.service,"chat_messages?select=id,sender_id,body,created_at&conversation_id=eq."+report.conversation_id+"&order=created_at.asc");
  const messages=await messagesRes.json();if(!messagesRes.ok)return NextResponse.json({error:"No se pudo cargar el contenido denunciado."},{status:502});
  return NextResponse.json({report,messages});
 }catch{return NextResponse.json({error:"Error interno al revisar la conversación."},{status:500});}
}
