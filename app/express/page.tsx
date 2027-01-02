"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import "./express.css";
import LiveMap from "./LiveMap";
import ChatPanel from "./ChatPanel";
import BrandMark from "@/components/BrandMark";

type ServiceRequest = { id: string; customer_id: string; provider_id: string; description: string; locality: string; service_address?: string | null; status: "pending" | "accepted" | "in_progress" | "declined" | "completed" | "cancelled"; created_at: string; started_at?: string | null; started_latitude?: number | null; started_longitude?: number | null; completed_at?: string | null; completion_report?: string | null; completed_latitude?: number | null; completed_longitude?: number | null; customer_confirmed_at?: string | null; direction: "incoming" | "outgoing"; otherParty: string; category?: string; };

type Provider = {
  id: string; user_id: string; display_name: string; category: string;
  locality: string; province: string; description: string; available_now: boolean; plan: "basic" | "pro";
  created_at: string; years_experience?: number | null; service_area?: string | null; work_schedule?: string | null; portfolio_url?: string | null;
  rating_average?: number; review_count?: number; recent_reviews?: { rating:number; comment:string; created_at:string }[];
  latitude?: number | null; longitude?: number | null; location_updated_at?: string | null;
};

const categories = ["Todos", "Albañilería", "Plomería", "Electricidad", "Gasista", "Pintura", "Carpintería", "Techista", "Herrero", "Jardinería", "Limpieza", "Refrigeración", "Mecánica"];
const provinces = ["Buenos Aires", "Ciudad Autónoma de Buenos Aires", "Catamarca", "Chaco", "Chubut", "Córdoba", "Corrientes", "Entre Ríos", "Formosa", "Jujuy", "La Pampa", "La Rioja", "Mendoza", "Misiones", "Neuquén", "Río Negro", "Salta", "San Juan", "San Luis", "Santa Cruz", "Santa Fe", "Santiago del Estero", "Tierra del Fuego", "Tucumán"];
const emptyForm = { display_name: "", category: "Plomería", locality: "", province: "", description: "", years_experience: "", service_area: "", work_schedule: "", portfolio_url: "", available_now: true };

export default function LaburoExpress() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [category, setCategory] = useState("Todos");
  const [locality, setLocality] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [showPublish, setShowPublish] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [requesting, setRequesting] = useState<string | null>(null);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [requestBusy, setRequestBusy] = useState<string | null>(null);
  const [dashboardTab, setDashboardTab] = useState<"incoming" | "outgoing">("incoming");
  const [notice, setNotice] = useState("");
  const [proCheckoutBusy, setProCheckoutBusy] = useState(false);
  const [membership, setMembership] = useState<{status:string;plan:"basic"|"pro"}|null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [customerLocation, setCustomerLocation] = useState<{latitude:number;longitude:number}|null>(null);
  const [locating, setLocating] = useState(false);
  const [reviewBusy, setReviewBusy] = useState<string | null>(null);
  const [reviewMessage, setReviewMessage] = useState("");
  const [complaintTopic, setComplaintTopic] = useState("Problema con un servicio");
  const [complaintSubject, setComplaintSubject] = useState("");
  const [complaintDetails, setComplaintDetails] = useState("");
  const [complaintContact, setComplaintContact] = useState("");
  const [complaintBusy, setComplaintBusy] = useState(false);
  const [complaintFeedback, setComplaintFeedback] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [alertRequest, setAlertRequest] = useState<ServiceRequest | null>(null);
  const seenIncomingIds = useRef<Set<string> | null>(null);
  const soundEnabledRef = useRef(false);

  function playNewRequestSound() {
    if (!soundEnabledRef.current || typeof window === "undefined") return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const audio = new AudioContextClass();
      [0, 0.22, 0.44].forEach((delay, index) => {
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = index === 1 ? 1046 : 880;
        gain.gain.setValueAtTime(0.0001, audio.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.22, audio.currentTime + delay + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + delay + 0.18);
        oscillator.connect(gain); gain.connect(audio.destination);
        oscillator.start(audio.currentTime + delay); oscillator.stop(audio.currentTime + delay + 0.2);
      });
      window.setTimeout(() => { void audio.close(); }, 1200);
    } catch { /* El navegador puede bloquear audio hasta una interacción del usuario. */ }
  }

  function enableRequestSound() {
    soundEnabledRef.current = true;
    setSoundEnabled(true);
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) { const audio = new AudioContextClass(); const oscillator = audio.createOscillator(); const gain = audio.createGain(); gain.gain.value = 0.08; oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(); oscillator.stop(audio.currentTime + 0.12); window.setTimeout(() => { void audio.close(); }, 250); }
    } catch { /* La alerta visual sigue disponible aunque el audio esté bloqueado. */ }
  }

  function locateCustomer() {
    if (!navigator.geolocation) { setMessage("Tu dispositivo no permite obtener la ubicación."); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(position => {
      setCustomerLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude });
      setLocating(false);
    }, () => { setMessage("No pudimos acceder a tu ubicación. Revisá los permisos del navegador."); setLocating(false); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  }

  function distanceAndEta(provider: Provider) {
    if (!customerLocation || typeof provider.latitude !== "number" || typeof provider.longitude !== "number" || !provider.location_updated_at || Date.now() - new Date(provider.location_updated_at).getTime() > 5 * 60 * 1000) return null;
    const rad = (n:number) => n * Math.PI / 180;
    const dLat = rad(provider.latitude - customerLocation.latitude), dLon = rad(provider.longitude - customerLocation.longitude);
    const a = Math.sin(dLat/2)**2 + Math.cos(rad(customerLocation.latitude))*Math.cos(rad(provider.latitude))*Math.sin(dLon/2)**2;
    const km = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return { km: km.toFixed(1), minutes: Math.max(5, Math.round((km / 25) * 60)) };
  }

  async function loadProviders() {
    if (!supabase) { setLoading(false); setMessage("La conexión con la base de datos todavía no está configurada."); return; }
    setLoading(true);
    const { data, error } = await supabase.from("professional_services").select("*").eq("active", true).order("plan", { ascending: false }).order("available_now", { ascending: false }).order("created_at", { ascending: false });
    if (error) setMessage("No pudimos cargar los profesionales. Verificá que esté instalada la actualización de LABURO EXPRESS en Supabase.");
    else {
      const rows = (data || []) as Provider[];
      const ids = rows.map(p => p.id);
      let reviews: any[] = [];
      if (ids.length) {
        const result = await supabase.from("professional_reviews").select("provider_id,rating,comment,created_at").in("provider_id", ids);
        if (!result.error) reviews = result.data || [];
      }
      const summaries = new Map<string, { total:number; count:number; recent:{rating:number;comment:string;created_at:string}[] }>();
      reviews.forEach(review => {
        const current = summaries.get(review.provider_id) || { total:0, count:0, recent:[] as {rating:number;comment:string;created_at:string}[] };
        current.total += Number(review.rating); current.count += 1;
        if (review.comment?.trim()) current.recent.push({ rating:Number(review.rating), comment:review.comment, created_at:review.created_at });
        current.recent.sort((a,b)=>new Date(b.created_at).getTime()-new Date(a.created_at).getTime());
        current.recent = current.recent.slice(0,2);
        summaries.set(review.provider_id, current);
      });
      setProviders(rows.map(p => {
        const summary = summaries.get(p.id);
        return { ...p, rating_average: summary?.count ? summary.total / summary.count : 0, review_count: summary?.count || 0, recent_reviews: summary?.recent || [] };
      }));
    }
    setLoading(false);
  }

  async function loadMembership(uid: string) {
    if (!supabase) return;
    const { data } = await supabase.from("professional_memberships").select("status,plan").eq("user_id", uid).maybeSingle();
    setMembership(data && data.status === "authorized" ? { status: data.status, plan: data.plan } : null);
  }

  async function loadRequests(uid: string) {
    if (!supabase) return;
    const { data: ownProfile } = await supabase.from("professional_services").select("id").eq("user_id", uid).maybeSingle();
    const [incoming, outgoing] = await Promise.all([
      ownProfile
        ? supabase.from("service_requests").select("*").eq("provider_id", ownProfile.id).order("created_at", { ascending: false })
        : Promise.resolve({ data: [] as any[] }),
      supabase.from("service_requests").select("*").eq("customer_id", uid).order("created_at", { ascending: false })
    ]);
    const incomingRows = ((incoming.data || []) as any[]).map(r => ({ ...r, direction: "incoming" as const, otherParty: "Cliente LABURO" }));
    const outgoingRows = ((outgoing.data || []) as any[]).map(r => ({ ...r, direction: "outgoing" as const, otherParty: "Profesional LABURO" }));
    const all: ServiceRequest[] = [...incomingRows, ...outgoingRows];
    const newestPending = incomingRows.find(r => r.status === "pending");
    if (seenIncomingIds.current === null) {
      seenIncomingIds.current = new Set(incomingRows.map(r => r.id));
      if (newestPending) setAlertRequest(newestPending);
    } else {
      const fresh = incomingRows.find(r => r.status === "pending" && !seenIncomingIds.current?.has(r.id));
      incomingRows.forEach(r => seenIncomingIds.current?.add(r.id));
      if (fresh) { setAlertRequest(fresh); playNewRequestSound(); }
    }
    setRequests(all.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
    const { count } = await supabase.from("user_notifications").select("id", { count: "exact", head: true }).is("read_at", null);
    setUnreadCount(count || 0);
  }

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    const client = supabase;
    client.auth.getUser().then(({ data }) => { const uid = data.user?.id ?? null; setUserId(uid); if (uid) { loadRequests(uid); loadMembership(uid); } });
    const { data: listener } = client.auth.onAuthStateChange((_event, session) => { const uid = session?.user.id ?? null; setUserId(uid); if (uid) { loadRequests(uid); loadMembership(uid); } else { setRequests([]); setMembership(null); } });
    loadProviders();
    const channel = client.channel("laburo-express-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "service_requests" }, async (payload) => {
        const { data } = await client.auth.getUser();
        const uid = data.user?.id;
        if (!uid) return;
        if (payload.eventType === "UPDATE") setNotice("Una solicitud de LABURO fue actualizada.");
        await loadRequests(uid);
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "user_notifications" }, async () => {
        const { data } = await client.auth.getUser();
        if (data.user) { setNotice("Tenés una nueva notificación en LABURO."); await loadRequests(data.user.id); }
      }).subscribe();
    const providerChannel = client.channel("laburo-provider-locations")
      .on("postgres_changes", { event: "*", schema: "public", table: "professional_services" }, () => loadProviders())
      .subscribe();
    return () => { listener.subscription.unsubscribe(); client.removeChannel(channel); client.removeChannel(providerChannel); };
  }, []);

  useEffect(() => {
    if (!userId) { seenIncomingIds.current = null; setAlertRequest(null); return; }
    const poll = () => { void loadRequests(userId); };
    const interval = window.setInterval(poll, 10000);
    return () => window.clearInterval(interval);
  }, [userId]);

  const ownAvailable = providers.some(p => p.user_id === userId && p.available_now);

  useEffect(() => {
    if (!supabase || !userId || !ownAvailable || !navigator.geolocation) return;
    const client = supabase;
    let lastSent = 0;
    const watchId = navigator.geolocation.watchPosition(position => {
      if (Date.now() - lastSent < 15000) return;
      lastSent = Date.now();
      client.from("professional_services").update({ latitude: position.coords.latitude, longitude: position.coords.longitude, location_updated_at: new Date().toISOString() }).eq("user_id", userId).then(({ error }) => {
        if (error) setNotice("No pudimos actualizar tu posición GPS. Revisá la configuración de LABURO.");
      });
    }, () => setNotice("Se perdió el permiso GPS. Tu ubicación puede dejar de actualizarse."), { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 });
    return () => navigator.geolocation.clearWatch(watchId);
  }, [userId, ownAvailable]);

  const filtered = useMemo(() => providers.filter(p =>
    (category === "Todos" || p.category === category) &&
    (!locality.trim() || `${p.locality} ${p.province || ""}`.toLocaleLowerCase("es-AR").includes(locality.trim().toLocaleLowerCase("es-AR"))) &&
    (!availableOnly || p.available_now)
  ), [providers, category, locality, availableOnly]);

  async function publishService(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !userId) { setMessage("Ingresá a tu cuenta desde la página principal para publicar tu perfil."); return; }
    setSaving(true); setMessage("");
    const { data: profile } = await supabase.from("profiles").select("display_name,province").eq("id", userId).maybeSingle();
    const { error } = await supabase.from("professional_services").upsert({
      user_id: userId, display_name: form.display_name.trim() || profile?.display_name || "Profesional LABURO",
      category: form.category, locality: form.locality.trim(), province: form.province.trim() || profile?.province?.trim() || "", description: form.description.trim(),
      years_experience: form.years_experience ? Number(form.years_experience) : 0, service_area: form.service_area.trim(), work_schedule: form.work_schedule.trim(), portfolio_url: form.portfolio_url.trim() || null,
      available_now: form.available_now, active: true
    }, { onConflict: "user_id" });
    if (error) setMessage("No se pudo publicar: " + error.message);
    else { setMessage("¡Tu perfil profesional ya está publicado!"); setShowPublish(false); await loadProviders(); }
    setSaving(false);
  }

  async function requestService(provider: Provider) {
    if (!supabase || !userId) { setMessage("Para solicitar un servicio, primero ingresá o creá tu cuenta desde LABURO."); return; }
    const description = window.prompt("Contale al profesional qué trabajo necesitás y cuándo:");
    if (!description?.trim()) return;
    const serviceAddress = window.prompt("Indicá el domicilio exacto donde se realizará el trabajo (calle y altura, piso/depto si corresponde):");
    if (!serviceAddress?.trim()) { setMessage("Necesitamos el domicilio para registrar el inicio y cierre del servicio."); return; }
    setRequesting(provider.id); setMessage("");
    const { error } = await supabase.from("service_requests").insert({
      customer_id: userId, provider_id: provider.id, description: description.trim(), service_address: serviceAddress.trim(), locality: `${provider.locality}${provider.province ? ", " + provider.province : ""}`, status: "pending"
    });
    if (error) setMessage("No se pudo enviar la solicitud: " + error.message);
    else setMessage("Solicitud enviada. El profesional podrá revisar tu pedido desde su cuenta.");
    setRequesting(null);
  }

  async function sendComplaint(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !userId) { setComplaintFeedback("Para enviar una queja o consulta, primero ingresá a tu cuenta LABURO."); return; }
    if (complaintSubject.trim().length < 4 || complaintDetails.trim().length < 15) { setComplaintFeedback("Contanos un poco más: el asunto debe tener al menos 4 caracteres y el detalle 15."); return; }
    setComplaintBusy(true); setComplaintFeedback("");
    const { error } = await supabase.from("platform_complaints").insert({
      user_id: userId, topic: complaintTopic, subject: complaintSubject.trim(),
      details: complaintDetails.trim(), contact: complaintContact.trim() || null
    });
    if (error) setComplaintFeedback("No pudimos enviar tu mensaje. Verificá que esté aplicada la actualización de soporte en Supabase.");
    else { setComplaintFeedback("Tu mensaje quedó registrado. Guardá esta confirmación; el equipo de LABURO podrá revisar tu caso."); setComplaintSubject(""); setComplaintDetails(""); setComplaintContact(""); }
    setComplaintBusy(false);
  }

  async function submitReview(request: ServiceRequest) {
    if (!supabase || !userId || request.status !== "completed") return;
    const ratingRaw = window.prompt("¿Cuántas estrellas le das a este profesional? Escribí un número del 1 al 5.");
    if (ratingRaw === null) return;
    const rating = Number(ratingRaw);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) { setReviewMessage("La puntuación debe ser un número entero entre 1 y 5."); return; }
    const comment = window.prompt("Dejá un comentario sobre el trabajo (opcional):") || "";
    setReviewBusy(request.id); setReviewMessage("");
    const { error } = await supabase.from("professional_reviews").insert({ request_id: request.id, provider_id: request.provider_id, customer_id: userId, rating, comment: comment.trim() });
    if (error) setReviewMessage(error.code === "23505" ? "Ya calificaste este trabajo." : "No se pudo guardar la reseña. Verificá que esté instalada la actualización de reputación en Supabase.");
    else { setReviewMessage("¡Gracias! Tu calificación fue publicada."); await loadProviders(); }
    setReviewBusy(null);
  }

  async function startMembershipCheckout(plan: "basic" | "pro") {
    if (!supabase || !userId) { setNotice("Ingresá a tu cuenta para contratar una membresía."); return; }
    setProCheckoutBusy(true);
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) { setNotice("Tu sesión venció. Volvé a ingresar."); setProCheckoutBusy(false); return; }
    try {
      const response = await fetch("/api/pro/checkout", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ plan }) });
      const result = await response.json();
      if (!response.ok || !result.checkoutUrl) setNotice(result.error || "No pudimos iniciar el pago.");
      else window.location.assign(result.checkoutUrl);
    } catch { setNotice("No pudimos conectar con Mercado Pago. Intentá nuevamente."); }
    setProCheckoutBusy(false);
  }

  async function updateRequestStatus(requestId: string, status: "accepted" | "declined") {
    if (!supabase) return;
    setRequestBusy(requestId);
    const { error } = await supabase.from("service_requests").update({ status }).eq("id", requestId);
    if (error) setMessage("No pudimos actualizar la solicitud: " + error.message);
    else { setNotice(status === "accepted" ? "Solicitud aceptada. Cuando llegues al domicilio, registrá el inicio de actividad." : "Solicitud rechazada."); if (userId) await loadRequests(userId); }
    setRequestBusy(null);
  }

  function getCurrentCoordinates(): Promise<{ latitude: number; longitude: number } | null> {
    return new Promise(resolve => {
      if (!navigator.geolocation) { resolve(null); return; }
      navigator.geolocation.getCurrentPosition(position => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }), () => resolve(null), { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 });
    });
  }

  async function startService(request: ServiceRequest) {
    if (!supabase || !userId || request.direction !== "incoming" || request.status !== "accepted") return;
    setRequestBusy(request.id);
    const coords = await getCurrentCoordinates();
    const { error } = await supabase.from("service_requests").update({
      status: "in_progress", started_at: new Date().toISOString(),
      started_latitude: coords?.latitude ?? null, started_longitude: coords?.longitude ?? null
    }).eq("id", request.id).eq("status", "accepted");
    if (error) setNotice("No se pudo registrar el inicio. Aplicá primero la actualización de LABURO en Supabase.");
    else { setNotice(coords ? "Inicio registrado con ubicación GPS." : "Inicio registrado con fecha y hora. No se pudo obtener GPS."); await loadRequests(userId); }
    setRequestBusy(null);
  }

  async function closeService(request: ServiceRequest) {
    if (!supabase || !userId || request.direction !== "incoming" || request.status !== "in_progress") return;
    const report = window.prompt("Reporte de cierre: describí brevemente qué trabajo realizaste y si quedó alguna observación.");
    if (!report?.trim() || report.trim().length < 8) { setNotice("El reporte de cierre debe tener al menos 8 caracteres."); return; }
    setRequestBusy(request.id);
    const coords = await getCurrentCoordinates();
    const { error } = await supabase.from("service_requests").update({
      status: "completed", completed_at: new Date().toISOString(), completion_report: report.trim(),
      completed_latitude: coords?.latitude ?? null, completed_longitude: coords?.longitude ?? null
    }).eq("id", request.id).eq("status", "in_progress");
    if (error) setNotice("No se pudo cerrar el servicio. Verificá que la actualización de Supabase esté instalada.");
    else { setNotice("Cierre reportado. El cliente podrá revisar y confirmar el servicio."); await loadRequests(userId); }
    setRequestBusy(null);
  }

  async function confirmService(request: ServiceRequest) {
    if (!supabase || !userId || request.direction !== "outgoing" || request.status !== "completed" || request.customer_confirmed_at) return;
    setRequestBusy(request.id);
    const { error } = await supabase.from("service_requests").update({ customer_confirmed_at: new Date().toISOString() }).eq("id", request.id).is("customer_confirmed_at", null);
    if (error) setNotice("No pudimos confirmar el servicio. Intentá nuevamente.");
    else { setNotice("Servicio confirmado. ¡Gracias por usar LABURO!"); await loadRequests(userId); }
    setRequestBusy(null);
  }

  async function toggleAvailability() {
    if (!supabase || !userId) { setMessage("Ingresá a tu cuenta para administrar tu disponibilidad."); return; }
    const own = providers.find(p => p.user_id === userId);
    if (!own) { setShowPublish(true); return; }
    if (!own.available_now) {
      if (!navigator.geolocation) { setMessage("Tu dispositivo no permite compartir ubicación GPS."); return; }
      setMessage("Activá el permiso de ubicación para aparecer en el mapa.");
      navigator.geolocation.getCurrentPosition(async position => {
        const { error } = await supabase!.from("professional_services").update({ available_now: true, latitude: position.coords.latitude, longitude: position.coords.longitude, location_updated_at: new Date().toISOString() }).eq("user_id", userId);
        if (error) setMessage("No pudimos activar tu ubicación. Aplicá primero la actualización de Supabase.");
        else { setMessage("¡Ahora aparecés como disponible en el mapa!"); await loadProviders(); }
      }, () => setMessage("No se concedió el permiso GPS. Tu perfil seguirá publicado sin ubicación en vivo."), { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 });
    } else {
      const { error } = await supabase.from("professional_services").update({ available_now: false, latitude: null, longitude: null, location_updated_at: null }).eq("user_id", userId);
      if (error) setMessage("No pudimos desactivar tu disponibilidad.");
      else { setMessage("Dejaste de compartir tu ubicación y ya no aparecés como disponible."); await loadProviders(); }
    }
  }

  return <main className="express-shell">
    <header className="express-nav"><Link href="/" className="express-brand"><BrandMark className="express-brand-mark" /> LABURO<span className="brand-point">.</span></Link><div className="express-nav-links"><Link href="/">Inicio LABURO</Link><a href="#profesionales">Profesionales</a><a href="#publicar">Sumarme</a></div><button className="express-outline" onClick={() => userId ? setShowPublish(true) : (window.location.href = "/")}>{userId ? "Mi perfil profesional" : "Ingresar / Registrarme"}</button></header>
    <section className="express-hero"><div className="express-hero-copy"><span className="express-eyebrow"><i/> SERVICIOS EN TODA ARGENTINA</span><h1>¿Qué necesitás<br/><em>resolver hoy?</em></h1><p>Encontrá profesionales en cualquier provincia, filtrá por localidad y consultá quién está disponible. Buscar y solicitar servicios es gratis.</p><div className="express-hero-pills"><span>✓ Búsqueda gratuita</span><span>✓ Contacto directo</span><span>✓ Toda Argentina</span></div></div><div className="express-hero-art"><img className="express-hero-photo" src="https://images.unsplash.com/photo-1790690334687-d0a1b73acee0?auto=format&fit=crop&fm=jpg&q=78&w=900" alt="Trabajador con chaleco de seguridad revisando un tablero eléctrico" loading="lazy"/></div></section>
    <section className="express-search"><label><span>⌕</span><input value={locality} onChange={e=>setLocality(e.target.value)} placeholder="Buscá por localidad o provincia: Córdoba, Mendoza, Morón..." /></label><button onClick={()=>document.getElementById("profesionales")?.scrollIntoView({behavior:"smooth"})}>Buscar profesionales →</button></section>
    <section className="express-dashboard" id="laburo-request-dashboard"><div className="express-dashboard-head"><div><span className="express-kicker">TU ACTIVIDAD</span><h2>Solicitudes y trabajos</h2><p>Administrá los pedidos que recibís y los servicios que solicitaste.</p></div><button className="express-outline" onClick={toggleAvailability}>Cambiar disponibilidad</button></div><div className="express-notification-count">Notificaciones sin leer: <b>{unreadCount}</b></div>{userId&&<div className="express-sound-control"><span>{soundEnabled?"🔔 Sonido de pedidos activado":"🔕 Activá el sonido para escuchar nuevos pedidos"}</span><button type="button" onClick={enableRequestSound}>{soundEnabled?"Probar sonido":"Activar sonido"}</button></div>}{alertRequest&&<div className="express-new-request-alert" role="alert" aria-live="assertive"><div className="express-alert-icon">!</div><div className="express-alert-copy"><strong>¡TENÉS UN NUEVO PEDIDO DE TRABAJO!</strong><span>{alertRequest.locality} · {alertRequest.description}</span><small>El pedido está esperando tu respuesta.</small></div><button type="button" onClick={()=>{setDashboardTab("incoming");document.getElementById("laburo-request-dashboard")?.scrollIntoView({behavior:"smooth",block:"start"});}}>Ver y responder</button><button type="button" className="express-alert-dismiss" aria-label="Cerrar aviso" onClick={()=>setAlertRequest(null)}>×</button></div>}<div className="express-dashboard-tabs"><button className={dashboardTab==="incoming"?"active":""} onClick={()=>setDashboardTab("incoming")}>Solicitudes recibidas ({requests.filter(r=>r.direction==="incoming").length})</button><button className={dashboardTab==="outgoing"?"active":""} onClick={()=>setDashboardTab("outgoing")}>Mis pedidos ({requests.filter(r=>r.direction==="outgoing").length})</button></div>{notice&&<div className="express-message">{notice}<button onClick={()=>setNotice("")}>Cerrar</button></div>}{reviewMessage&&<div className="express-message" role="status">{reviewMessage}<button onClick={()=>setReviewMessage("")}>Cerrar</button></div>}{!userId?<p className="express-dashboard-empty">Ingresá a tu cuenta para ver y administrar tus solicitudes.</p>:requests.filter(r=>r.direction===dashboardTab).length===0?<p className="express-dashboard-empty">Todavía no tenés solicitudes en esta sección.</p>:<div className="express-request-list">{requests.filter(r=>r.direction===dashboardTab).map(r=><article className="express-request-card" key={r.id}><div><strong>{r.direction==="incoming"?"Pedido de un cliente":"Solicitud enviada"}</strong><span>{r.locality} · {new Date(r.created_at).toLocaleString("es-AR")}</span>{r.service_address&&<p className="request-address">⌖ Domicilio: {r.service_address}</p>}<p>{r.description}</p><small>Estado: <b className={"status-"+r.status}>{r.status==="pending"?"Pendiente":r.status==="accepted"?"Aceptada":r.status==="in_progress"?"En actividad":r.status==="declined"?"Rechazada":r.status==="completed"?"Cierre reportado":"Cancelada"}</b></small>{r.started_at&&<small className="request-timestamp">Inicio: {new Date(r.started_at).toLocaleString("es-AR")}{typeof r.started_latitude==="number"&&typeof r.started_longitude==="number"?" · GPS registrado":""}</small>}{r.completed_at&&<small className="request-timestamp">Cierre: {new Date(r.completed_at).toLocaleString("es-AR")}{typeof r.completed_latitude==="number"&&typeof r.completed_longitude==="number"?" · GPS registrado":""}</small>}{r.completion_report&&<p className="request-completion-report"><b>Reporte del profesional:</b> {r.completion_report}</p>}{r.direction==="outgoing"&&r.status==="completed"&&<small className="request-confirm-state">{r.customer_confirmed_at?"✓ Confirmaste la finalización":"El profesional informó que terminó. Revisá el reporte y confirmá el servicio."}</small>}</div>{r.direction==="outgoing"&&r.status==="completed"&&!r.customer_confirmed_at&&<button className="express-review-button" disabled={requestBusy===r.id} onClick={()=>confirmService(r)}>{requestBusy===r.id?"Guardando...":"Confirmar servicio"}</button>}{r.direction==="outgoing"&&r.status==="completed"&&r.customer_confirmed_at&&<button className="express-review-button" disabled={reviewBusy===r.id} onClick={()=>submitReview(r)}>{reviewBusy===r.id?"Enviando...":"★ Calificar profesional"}</button>}{r.direction==="incoming"&&r.status==="pending"&&<div className="express-request-actions"><button disabled={requestBusy===r.id} onClick={()=>updateRequestStatus(r.id,"accepted")}>Aceptar</button><button disabled={requestBusy===r.id} onClick={()=>updateRequestStatus(r.id,"declined")}>Rechazar</button></div>}{r.direction==="incoming"&&r.status==="accepted"&&<button className="express-outline" disabled={requestBusy===r.id} onClick={()=>startService(r)}>📍 Registrar llegada e iniciar</button>}{r.direction==="incoming"&&r.status==="in_progress"&&<button className="express-outline request-close-button" disabled={requestBusy===r.id} onClick={()=>closeService(r)}>{requestBusy===r.id?"Registrando...":"✓ Reportar y cerrar servicio"}</button>}{userId&&["accepted","in_progress","completed"].includes(r.status)&&<ChatPanel requestId={r.id} userId={userId}/>}</article>)}</div>}</section>
    <LiveMap providers={filtered} customerLocation={customerLocation} onLocate={locateCustomer} locating={locating} />
    <section className="express-content" id="profesionales"><div className="express-section-heading"><div><span className="express-kicker">CONECTÁ CON QUIEN SABE</span><h2>Profesionales disponibles</h2><p>Elegí un rubro y encontrá a la persona indicada.</p></div><button className="express-publish" id="publicar" onClick={()=>userId ? setShowPublish(true) : (window.location.href="/")}>＋ Ofrecer mis servicios</button></div>
      <div className="express-categories">{categories.map(c=><button key={c} className={category===c?"selected":""} onClick={()=>setCategory(c)}>{c}</button>)}</div>
      <label className="express-available-filter"><input type="checkbox" checked={availableOnly} onChange={e=>setAvailableOnly(e.target.checked)}/> Mostrar solamente disponibles ahora <span className="live-dot"/></label>
      {message && <div className="express-message" role="status">{message}</div>}
      {loading ? <div className="express-empty">Buscando profesionales...</div> : filtered.length===0 ? <div className="express-empty"><div>⌕</div><h3>Todavía no hay profesionales publicados con estos filtros.</h3><p>Estamos preparando la red inicial de LABURO. Podés ser uno de los primeros en registrarte.</p><button onClick={()=>setShowPublish(true)}>Publicar mi perfil profesional</button></div> :
      <div className="express-grid">{filtered.map(p=><article className={`professional-card ${p.plan==="pro"?"professional-card-pro":""}`} key={p.id}><div className="professional-top"><div className="professional-avatar">{p.display_name.slice(0,1).toUpperCase()}</div><div className="professional-name"><strong>{p.display_name}</strong><span>{p.category}</span></div>{p.plan==="pro"&&<span className="pro-tag">PRO</span>}</div><div className="professional-rating" aria-label={p.review_count ? `Puntuación ${p.rating_average?.toFixed(1)} de 5` : "Sin calificaciones"}><span className="professional-stars">★★★★★</span><strong>{p.review_count ? p.rating_average?.toFixed(1) : "Nuevo"}</strong><small>{p.review_count ? `(${p.review_count} ${p.review_count===1?"opinión":"opiniones"})` : "Todavía sin reseñas"}</small></div><div className="professional-location">⌖ {p.locality}{p.province ? `, ${p.province}` : ", Argentina"}</div>{distanceAndEta(p)&&<div className="professional-distance">📍 A {distanceAndEta(p)!.km} km · Llegada estimada: {distanceAndEta(p)!.minutes} min*</div>}{p.available_now&&typeof p.latitude==="number"&&<div className="professional-gps-live"><i/> Ubicación GPS compartida</div>}<div className="professional-profile-details"><p>{p.description || "Profesional independiente registrado en LABURO."}</p><div><b>Experiencia:</b> {p.years_experience ? `${p.years_experience} años` : "Sin especificar"}</div><div><b>Zona de trabajo:</b> {p.service_area || p.locality}</div><div><b>Horarios:</b> {p.work_schedule || "A coordinar"}</div>{p.portfolio_url&&<a href={p.portfolio_url} target="_blank" rel="noreferrer">Ver trabajos / portfolio ↗</a>}{p.recent_reviews?.map((review,i)=><div className="professional-review-quote" key={i}><span>{"★".repeat(review.rating)}{"☆".repeat(5-review.rating)}</span><p>“{review.comment}”</p></div>)}</div><div className="professional-status">{p.available_now?<><i className="live-dot"/> Disponible ahora</>:<><i className="offline-dot"/> No disponible ahora</>}</div><button className="professional-contact" disabled={requesting===p.id || p.user_id===userId} onClick={()=>requestService(p)}>{p.user_id===userId?"Este es tu perfil":requesting===p.id?"Enviando...":"Solicitar servicio →"}</button></article>)}</div>}
    </section>
    <section className="laburo-help-section" id="ayuda">
      <div className="laburo-help-heading"><span className="express-kicker">TRANSPARENCIA Y ACOMPAÑAMIENTO</span><h2>¿Tenés dudas o algo no salió bien?</h2><p>Te explicamos cómo funciona LABURO y te damos un canal para contarnos cualquier inconveniente.</p></div>
      <div className="laburo-help-grid">
        <div className="laburo-faq-list">
          <h3>Cómo funciona LABURO</h3>
          <details open><summary>¿Cómo contrato a un profesional?</summary><p>Buscá por oficio, localidad o provincia, revisá la ficha, experiencia y opiniones. Después tocá “Solicitar servicio” y describí qué necesitás. El profesional recibe el pedido y puede aceptarlo o rechazarlo.</p></details>
          <details><summary>¿LABURO cobra al cliente por buscar o solicitar?</summary><p>No. Buscar profesionales y enviar solicitudes es gratis para clientes y empresas. El precio del trabajo se acuerda directamente entre cliente y profesional antes de comenzar.</p></details>
          <details><summary>¿Cómo se acuerda el precio y el alcance?</summary><p>Cliente y profesional deben conversar y dejar claros el trabajo incluido, materiales, costos adicionales, forma de pago y plazos. LABURO conecta a las partes; no fija presupuestos ni cobra el valor del trabajo.</p></details>
          <details><summary>¿Cómo se registra el inicio y cierre de un servicio?</summary><p>Al solicitar, el cliente informa el domicilio exacto. Cuando el profesional llega, registra el inicio con fecha y hora y, si autoriza GPS, la ubicación. Al terminar, envía un reporte de cierre. El cliente revisa el informe, confirma el servicio y luego puede calificar.</p></details><details><summary>¿Cuándo se puede calificar?</summary><p>Después de que el profesional reporte el cierre y el cliente confirme la finalización, el cliente puede dejar una puntuación de 1 a 5 estrellas y un comentario. Cada solicitud admite una sola reseña.</p></details>
          <details><summary>¿Qué pagan los profesionales?</summary><p>Durante los primeros 90 días de lanzamiento, los profesionales pueden publicar y recibir solicitudes gratis. Después del lanzamiento se informarán los planes Básico y PRO; no se realizará ningún cobro automático ni se activará una membresía sin aceptación voluntaria.</p></details>
          <details><summary>¿LABURO garantiza el resultado del trabajo?</summary><p>No. El servicio lo presta un profesional independiente y el acuerdo se realiza entre las partes. Antes de contratar, verificá referencias, alcance, precio y cualquier habilitación que el trabajo requiera.</p></details>
          <details><summary>¿Qué hago si el profesional no responde o hay un desacuerdo?</summary><p>Primero intentá comunicarte con la otra parte y conservar los mensajes, presupuestos y comprobantes. Si no se resuelve, enviá una queja desde este formulario con los datos del pedido. LABURO podrá revisar el reporte según la información disponible.</p></details>
          <details><summary>¿Cómo cuido mi seguridad?</summary><p>No compartas contraseñas ni códigos de verificación. Confirmá identidad, domicilio, presupuesto y condiciones antes de coordinar. Para trabajos regulados, comprobá que la persona tenga las matrículas o habilitaciones exigidas.</p></details>
        </div>
        <form className="laburo-complaint-form" onSubmit={sendComplaint}>
          <span className="express-kicker">CANAL DE ATENCIÓN</span><h3>Enviar una queja o consulta</h3><p>Usá este espacio para reportar un inconveniente, hacer una sugerencia o pedir ayuda.</p>
          <label>Motivo<select value={complaintTopic} onChange={e=>setComplaintTopic(e.target.value)}><option>Problema con un servicio</option><option>Profesional no responde</option><option>Problema con una solicitud</option><option>Pago o membresía</option><option>Conducta inapropiada o seguridad</option><option>Problema técnico</option><option>Otra consulta o sugerencia</option></select></label>
          <label>Asunto<input required minLength={4} maxLength={120} value={complaintSubject} onChange={e=>setComplaintSubject(e.target.value)} placeholder="Resumí el motivo"/></label>
          <label>Contanos qué ocurrió<textarea required minLength={15} maxLength={3000} rows={5} value={complaintDetails} onChange={e=>setComplaintDetails(e.target.value)} placeholder="Si corresponde, incluí fecha, localidad y datos del pedido. No compartas contraseñas ni datos bancarios."/></label>
          <label>Medio de contacto (opcional)<input value={complaintContact} onChange={e=>setComplaintContact(e.target.value)} placeholder="Correo o teléfono"/></label>
          {!userId&&<small>Para registrar el caso necesitás iniciar sesión. Así podemos asociarlo a tu cuenta y dar seguimiento.</small>}
          {complaintFeedback&&<div className="express-message" role="status">{complaintFeedback}</div>}
          <button className="express-submit" type="submit" disabled={complaintBusy}>{complaintBusy?"Enviando...":"Enviar a LABURO →"}</button>
          <small>Este canal registra tu reporte; no es un servicio de emergencias ni garantiza una respuesta inmediata.</small>
        </form>
      </div>
    </section>
    <section className="express-join"><div><span className="express-kicker">¿TRABAJÁS POR TU CUENTA?</span><h2>Que te encuentren cuando te necesitan.</h2><p>Creá tu cuenta y publicá tus servicios gratis durante los primeros 90 días de LABURO.</p></div><button onClick={()=>userId?setShowPublish(true):(window.location.href="/")}>Publicar gratis →</button></section>
    <section className="express-plans"><div className="express-plans-heading"><span className="express-kicker">TU TRABAJO MERECE OPORTUNIDADES</span><h2>Lanzamiento inicial: publicación gratuita.</h2><p>Durante los primeros 90 días, todos los profesionales podrán publicar su perfil y recibir solicitudes sin pagar. Los planes Básico y PRO se habilitarán al finalizar el lanzamiento, con aviso previo y aceptación voluntaria.</p></div><div className="express-plan-grid"><article className="express-plan-card"><span className="express-plan-label">PARA EMPEZAR</span><h3>LABURO Básico</h3><strong className="express-plan-price">$5.000 <small>/ mes</small></strong><ul><li>Perfil profesional publicado</li><li>Aparecer en las búsquedas</li><li>Recibir solicitudes de trabajo</li><li>Administrar tus pedidos en EXPRESS</li></ul><button disabled={true}>Disponible después del lanzamiento</button></article><article className="express-plan-card express-plan-featured"><span className="express-plan-label">MÁXIMA VISIBILIDAD</span><span className="express-plan-ribbon">PRO</span><h3>LABURO PRO</h3><strong className="express-plan-price">$10.000 <small>/ mes</small></strong><ul><li>Todo lo incluido en Básico</li><li>Prioridad en los primeros puestos</li><li>Insignia de profesional PRO</li><li>Mayor visibilidad en las búsquedas</li></ul><button disabled={true}>Disponible después del lanzamiento</button></article></div><p className="express-plans-foot">{membership?`Tu membresía activa es ${membership.plan==="pro"?"LABURO PRO":"LABURO Básico"}.`:"La publicación es gratuita durante los primeros 90 días. No se realizará ningún cobro automático."}</p></section>
    <footer className="express-footer"><Link href="/">LABURO.</Link><span>La plataforma que conecta trabajo y oportunidades · Argentina</span><a href="#ayuda">Ayuda y quejas</a><span className="express-footer-credit">Desarrollada por <a href="https://brightforge-digital-agency.vercel.app/" target="_blank" rel="noopener noreferrer">BrightForge</a></span></footer>
    {showPublish&&<div className="express-modal-backdrop" onClick={()=>setShowPublish(false)}><form className="express-modal" onSubmit={publishService} onClick={e=>e.stopPropagation()}><button type="button" className="express-modal-close" onClick={()=>setShowPublish(false)}>×</button><span className="express-kicker">TU PERFIL EN LABURO</span><h2>Ofrecé tus servicios</h2><p>Tu perfil se publicará gratis durante los primeros 90 días de lanzamiento.</p><label>Nombre o nombre comercial<input required value={form.display_name} onChange={e=>setForm({...form,display_name:e.target.value})} placeholder="Ej.: Juan Pérez"/></label><label>Rubro principal<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{categories.filter(c=>c!=="Todos").map(c=><option key={c}>{c}</option>)}</select></label><label>Localidad<input required value={form.locality} onChange={e=>setForm({...form,locality:e.target.value})} placeholder="Ej.: Godoy Cruz"/></label><label>Provincia<select required value={form.province} onChange={e=>setForm({...form,province:e.target.value})}><option value="">Seleccioná tu provincia</option>{provinces.map(province=><option key={province} value={province}>{province}</option>)}</select></label><label>Descripción de tus servicios<textarea value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Contá qué trabajos realizás, tus especialidades, materiales y qué te diferencia..." rows={4}/></label><label>Años de experiencia<input type="number" min="0" max="60" value={form.years_experience} onChange={e=>setForm({...form,years_experience:e.target.value})} placeholder="Ej.: 8"/></label><label>Barrios o localidades donde trabajás<input value={form.service_area} onChange={e=>setForm({...form,service_area:e.target.value})} placeholder="Ej.: Godoy Cruz, Guaymallén y alrededores"/></label><label>Días y horarios de atención<input value={form.work_schedule} onChange={e=>setForm({...form,work_schedule:e.target.value})} placeholder="Ej.: Lunes a sábado, 8 a 18 h"/></label><label>Enlace a fotos de trabajos o portfolio<input type="url" value={form.portfolio_url} onChange={e=>setForm({...form,portfolio_url:e.target.value})} placeholder="https://..."/></label><label className="express-check"><input type="checkbox" checked={form.available_now} onChange={e=>setForm({...form,available_now:e.target.checked})}/> Estoy disponible para recibir trabajos ahora</label><div className="express-message">Lanzamiento gratuito: publicar y recibir solicitudes no tiene costo durante los primeros 90 días.</div><button className="express-submit" disabled={saving}>{saving?"Publicando...":"Publicar mi perfil gratis"}</button>{!userId&&<small>Para publicar, primero necesitás iniciar sesión en la página principal de LABURO.</small>}</form></div>}
  </main>;
}
