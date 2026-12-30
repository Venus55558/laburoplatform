"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import "./admin.css";
type ChatReport = { id:string; conversation_id:string; message_id:string; reporter_id:string; reason:string; details:string|null; status:string; created_at:string };
type ChatMessage = { id:string; sender_id:string; body:string; created_at:string };
type Complaint = { id:string; user_id:string; topic:string; subject:string; details:string; contact:string|null; status:"received"|"in_review"|"answered"|"closed"; created_at:string; updated_at:string };
const labels:Record<Complaint["status"],string> = { received:"Recibida", in_review:"En revisión", answered:"Respondida", closed:"Cerrada" };
export default function LaburoAdmin() {
 const [complaints,setComplaints]=useState<Complaint[]>([]); const [filter,setFilter]=useState("all"); const [search,setSearch]=useState(""); const [selected,setSelected]=useState<string|null>(null);
 const [chatReports,setChatReports]=useState<ChatReport[]>([]); const [chatMessages,setChatMessages]=useState<ChatMessage[]>([]); const [selectedChatReport,setSelectedChatReport]=useState<string|null>(null); const [chatLoading,setChatLoading]=useState(false);\n const [loading,setLoading]=useState(true); const [busy,setBusy]=useState<string|null>(null); const [message,setMessage]=useState(""); const [email,setEmail]=useState<string|null>(null);
 const load=useCallback(async()=>{
  if(!supabase){setMessage("La conexión con Supabase no está configurada.");setLoading(false);return;}
  const {data}=await supabase.auth.getSession(); const token=data.session?.access_token;
  if(!token){setMessage("Iniciá sesión con la cuenta administradora.");setLoading(false);return;}
  const response=await fetch("/api/admin/complaints",{headers:{Authorization:"Bearer "+token},cache:"no-store"}); const result=await response.json();
  if(!response.ok)setMessage(result.error||"No se pudo abrir el panel."); else {setComplaints(result.complaints||[]);setMessage("");} setLoading(false);
 },[]);
 useEffect(()=>{if(!supabase){setLoading(false);return;} supabase.auth.getUser().then(({data})=>setEmail(data.user?.email||null)); load(); loadChatReports();},[load]);
 async function loadChatReports(){
  if(!supabase)return;const {data}=await supabase.auth.getSession();const token=data.session?.access_token;if(!token)return;
  const response=await fetch("/api/admin/chat-reports",{headers:{Authorization:"Bearer "+token},cache:"no-store"});const result=await response.json();
  if(response.ok)setChatReports(result.reports||[]);else setMessage(result.error||"No se pudieron cargar las denuncias de chat.");
 }
 async function inspectChat(report:ChatReport){
  if(!supabase)return;setSelectedChatReport(report.id);setChatLoading(true);setChatMessages([]);
  const {data}=await supabase.auth.getSession();const token=data.session?.access_token;
  if(!token){setMessage("Tu sesión venció. Volvé a ingresar.");setChatLoading(false);return;}
  const response=await fetch("/api/admin/chat-reports",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({reportId:report.id})});
  const result=await response.json();if(!response.ok)setMessage(result.error||"No se pudo revisar la conversación.");else setChatMessages(result.messages||[]);
  setChatLoading(false);
 }
 async function updateStatus(item:Complaint,status:Complaint["status"]){
  if(!supabase)return;setBusy(item.id);setMessage("");const {data}=await supabase.auth.getSession();const token=data.session?.access_token;
  if(!token){setMessage("Tu sesión venció. Volvé a ingresar.");setBusy(null);return;}
  const response=await fetch("/api/admin/complaints",{method:"PATCH",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({id:item.id,status})});const result=await response.json();
  if(!response.ok)setMessage(result.error||"No se pudo guardar el cambio.");else setComplaints(rows=>rows.map(row=>row.id===item.id?result.complaint:row));setBusy(null);
 }
 const visible=useMemo(()=>complaints.filter(item=>{const match=filter==="all"||item.status===filter;const hay=(item.subject+" "+item.details+" "+item.topic+" "+(item.contact||"")+" "+item.user_id).toLowerCase();return match&&(!search.trim()||hay.includes(search.trim().toLowerCase()));}),[complaints,filter,search]);
 const current=complaints.find(item=>item.id===selected)||null;
 const counts={received:complaints.filter(x=>x.status==="received").length,in_review:complaints.filter(x=>x.status==="in_review").length,answered:complaints.filter(x=>x.status==="answered").length,closed:complaints.filter(x=>x.status==="closed").length};
 return <main className="lab-admin">
  <header className="lab-admin-nav"><Link href="/" className="lab-admin-brand"><b>L</b> LABURO<span>.</span><small>ADMIN</small></Link><div><span>{email||"Sesión"}</span><Link href="/express">Volver a EXPRESS ↗</Link></div></header>
  <section className="lab-admin-hero"><div><span className="lab-admin-kicker">CENTRO DE OPERACIONES</span><h1>Quejas y consultas</h1><p>Revisá los reportes enviados por la comunidad y actualizá su estado de seguimiento.</p></div><button onClick={()=>{setLoading(true);load();}}>↻ Actualizar</button></section>
  <section className="lab-admin-stats"><article><small>TOTAL</small><strong>{complaints.length}</strong></article><article><small>RECIBIDAS</small><strong>{counts.received}</strong></article><article><small>EN REVISIÓN</small><strong>{counts.in_review}</strong></article><article><small>RESPONDIDAS / CERRADAS</small><strong>{counts.answered+counts.closed}</strong></article></section>
  {message&&<div className="lab-admin-message" role="status">{message}</div>}
  <section className="lab-admin-workspace"><div className="lab-admin-inbox"><div className="lab-admin-tools"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar por asunto, texto o contacto..." aria-label="Buscar reportes"/><select value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Filtrar por estado"><option value="all">Todos los estados</option><option value="received">Recibidas</option><option value="in_review">En revisión</option><option value="answered">Respondidas</option><option value="closed">Cerradas</option></select></div>
   {loading?<p className="lab-admin-empty">Cargando reportes...</p>:visible.length?<div className="lab-admin-list">{visible.map(item=><button key={item.id} className={"lab-admin-item "+(selected===item.id?"active":"")} onClick={()=>setSelected(item.id)}><span className="lab-admin-item-top"><b>{item.subject}</b><i className={"lab-admin-status "+item.status}>{labels[item.status]}</i></span><small>{item.topic} · {new Date(item.created_at).toLocaleString("es-AR")}</small><p>{item.details}</p></button>)}</div>:<p className="lab-admin-empty">{complaints.length?"No hay reportes que coincidan con el filtro.":"Todavía no hay reportes registrados."}</p>}</div>
   <aside className="lab-admin-detail">{current?<><span className="lab-admin-kicker">DETALLE DEL REPORTE</span><h2>{current.subject}</h2><p className="lab-admin-detail-meta">{current.topic} · {new Date(current.created_at).toLocaleString("es-AR")}</p><div className="lab-admin-detail-body">{current.details}</div><dl><dt>ID del usuario</dt><dd>{current.user_id}</dd><dt>Contacto aportado</dt><dd>{current.contact||"No indicó un medio de contacto"}</dd><dt>Última actualización</dt><dd>{new Date(current.updated_at).toLocaleString("es-AR")}</dd></dl><label>Estado del caso<select value={current.status} disabled={busy===current.id} onChange={e=>updateStatus(current,e.target.value as Complaint["status"])}>{Object.entries(labels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><small>El cambio queda guardado en LABURO. La respuesta al usuario debe realizarse por el canal indicado; el panel todavía no envía correos.</small></>:<div className="lab-admin-empty lab-admin-select-hint">Seleccioná un reporte para ver el detalle y gestionar su estado.</div>}</aside>
  </section>
  <section className="lab-admin-chat-moderation">
   <div><span className="lab-admin-kicker">SEGURIDAD Y CONVIVENCIA</span><h2>Denuncias de conversaciones</h2><p>Solo se muestran chats reportados por sus participantes. Cada apertura queda registrada en la bitácora.</p></div>
   <button onClick={loadChatReports}>↻ Actualizar denuncias</button>
   {chatReports.length===0?<p className="lab-admin-empty">No hay denuncias de mensajes registradas.</p>:<div className="lab-admin-chat-grid"><div className="lab-admin-chat-list">{chatReports.map(report=><button key={report.id} className={selectedChatReport===report.id?"active":""} onClick={()=>inspectChat(report)}><b>{report.reason}</b><small>{new Date(report.created_at).toLocaleString("es-AR")} · {report.status}</small><span>{report.details||"Sin detalles adicionales"}</span></button>)}</div><div className="lab-admin-chat-view">{selectedChatReport?<>{chatLoading?<p className="lab-admin-empty">Abriendo y registrando el acceso...</p>:chatMessages.length?chatMessages.map(msg=><article key={msg.id}><small>{msg.sender_id} · {new Date(msg.created_at).toLocaleString("es-AR")}</small><p>{msg.body}</p></article>):<p className="lab-admin-empty">No hay mensajes disponibles en esta conversación.</p>}</>:<p className="lab-admin-empty">Seleccioná una denuncia para revisar el contexto completo del chat.</p>}</div></div>}
  </section><footer className="lab-admin-footer">LABURO · Administración interna · Acceso restringido</footer></main>;
}