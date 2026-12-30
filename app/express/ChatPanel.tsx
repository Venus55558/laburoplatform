"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

type Message = { id:string; sender_id:string; body:string; created_at:string };
const reasons = ["Acoso o amenazas","Intento de estafa","Solicitud de pago sospechosa","Incumplimiento del trabajo","Comportamiento inapropiado","Otro"];

export default function ChatPanel({ requestId, userId }: { requestId:string; userId:string }) {
  const [conversationId,setConversationId]=useState<string|null>(null);
  const [messages,setMessages]=useState<Message[]>([]);
  const [body,setBody]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [reportMessage,setReportMessage]=useState("");
  const [reporting,setReporting]=useState<string|null>(null);
  const [reason,setReason]=useState(reasons[0]);
  const [details,setDetails]=useState("");
  const [reportBusy,setReportBusy]=useState(false);

  const load=useCallback(async()=>{
    if(!supabase)return;
    const {data:rpc,error:rpcError}=await supabase.rpc("get_or_create_service_conversation",{p_service_request_id:requestId});
    if(rpcError||!rpc){setError("No se pudo abrir el chat. Verificá que la actualización de mensajería esté aplicada en Supabase.");return;}
    setConversationId(rpc as string);
    const {data,error:loadError}=await supabase.from("chat_messages").select("id,sender_id,body,created_at").eq("conversation_id",rpc).order("created_at",{ascending:true});
    if(loadError)setError("No se pudieron cargar los mensajes.");
    else setMessages((data||[]) as Message[]);
  },[requestId]);

  useEffect(()=>{load();},[load]);
  useEffect(()=>{
    if(!supabase||!conversationId)return;
    const channel=supabase.channel("laburo-chat-"+conversationId)
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"chat_messages",filter:"conversation_id=eq."+conversationId},payload=>{
        const msg=payload.new as Message;
        setMessages(current=>current.some(m=>m.id===msg.id)?current:[...current,msg]);
      }).subscribe();
    return ()=>{supabase?.removeChannel(channel);};
  },[conversationId]);

  async function send(event:React.FormEvent){
    event.preventDefault();
    const text=body.trim();
    if(!supabase||!conversationId||!text||busy)return;
    setBusy(true);setError("");
    const {data,error:sendError}=await supabase.from("chat_messages").insert({conversation_id:conversationId,sender_id:userId,body:text}).select("id,sender_id,body,created_at").single();
    if(sendError)setError("No se pudo enviar el mensaje. Intentá nuevamente.");
    else{setMessages(current=>[...current,data as Message]);setBody("");}
    setBusy(false);
  }

  async function submitReport(messageId:string){
    if(!supabase||!conversationId)return;
    setReportBusy(true);setReportMessage("");
    const {error:reportError}=await supabase.from("chat_message_reports").insert({message_id:messageId,conversation_id:conversationId,reporter_id:userId,reason,details:details.trim()||null});
    if(reportError)setReportMessage(reportError.code==="23505"?"Ya denunciaste este mensaje.":"No se pudo enviar la denuncia.");
    else{setReportMessage("Denuncia enviada. El equipo autorizado podrá revisar este chat para investigar el reporte.");setReporting(null);setDetails("");}
    setReportBusy(false);
  }

  return <section className="laburo-chat-panel">
    <div className="laburo-chat-head"><div><b>Chat privado del servicio</b><small>Solo vos y la otra persona pueden leer estos mensajes.</small></div><span>● Privado</span></div>
    {error&&<p className="laburo-chat-error" role="status">{error}</p>}
    <div className="laburo-chat-messages" aria-live="polite">
      {messages.length===0?<p className="laburo-chat-empty">Todavía no hay mensajes. Coordiná los detalles del trabajo por acá.</p>:messages.map(msg=><article key={msg.id} className={"laburo-chat-bubble "+(msg.sender_id===userId?"mine":"theirs")}><p>{msg.body}</p><small>{msg.sender_id===userId?"Vos":"Participante"} · {new Date(msg.created_at).toLocaleString("es-AR")}</small><button type="button" onClick={()=>{setReporting(reporting===msg.id?null:msg.id);setReportMessage("");}}>Denunciar mensaje</button>{reporting===msg.id&&<div className="laburo-chat-report"><label>Motivo<select value={reason} onChange={e=>setReason(e.target.value)}>{reasons.map(item=><option key={item}>{item}</option>)}</select></label><label>Detalles (opcional)<textarea value={details} onChange={e=>setDetails(e.target.value)} maxLength={2000} placeholder="Contanos qué ocurrió..."/></label><button type="button" disabled={reportBusy} onClick={()=>submitReport(msg.id)}>{reportBusy?"Enviando...":"Enviar denuncia"}</button></div>}</article>)}
    </div>
    {reportMessage&&<p className="laburo-chat-success" role="status">{reportMessage}</p>}
    <form className="laburo-chat-compose" onSubmit={send}><textarea value={body} onChange={e=>setBody(e.target.value)} maxLength={5000} placeholder="Escribí un mensaje..." required/><button disabled={busy||!body.trim()||!conversationId}>{busy?"Enviando...":"Enviar"}</button></form>
    <small className="laburo-chat-privacy">No compartas contraseñas ni datos bancarios. Los mensajes denunciados podrán ser revisados por moderadores autorizados y cada acceso quedará registrado.</small>
  </section>;
}
