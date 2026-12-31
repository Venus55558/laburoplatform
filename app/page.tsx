"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import BrandMark from "@/components/BrandMark";

type Profile = { id: string; display_name: string; account_type: "worker" | "professional" | "company" | "contractor"; bio: string; province: string; locality: string; avatar_url: string | null; };

type Listing = {
  id: number; title: string; company: string; location: string;
  category: string; kind: "Empleo" | "Servicio" | "Contrato";
  detail: string; initials: string; color: string; time: string;
};

const listings: Listing[] = [
  { id: 1, title: "Buscamos albañiles para obra", company: "Constructora del Oeste", location: "Morón", category: "Construcción", kind: "Empleo", detail: "Incorporación para proyecto. Condiciones y remuneración a conversar.", initials: "CO", color: "blue", time: "Hace 2 h" },
  { id: 2, title: "Instalaciones eléctricas domiciliarias", company: "Servicio profesional", location: "Merlo", category: "Electricidad", kind: "Servicio", detail: "Instalaciones, reparaciones y mantenimiento para hogares y comercios.", initials: "SP", color: "cyan", time: "Hace 4 h" },
  { id: 3, title: "Contratista busca equipo de plomería", company: "Grupo de obras", location: "Ramos Mejía", category: "Plomería", kind: "Contrato", detail: "Equipo con experiencia para incorporarse a trabajos por proyecto.", initials: "GO", color: "purple", time: "Ayer" },
  { id: 4, title: "Se busca pintor para departamento", company: "Cliente particular", location: "Ituzaingó", category: "Pintura", kind: "Empleo", detail: "Trabajo puntual. Alcance, fecha y presupuesto a conversar.", initials: "CP", color: "orange", time: "Ayer" },
];
const categories = [
  { name: "Construcción", icon: "▥", color: "cat-blue" },
  { name: "Electricidad", icon: "ϟ", color: "cat-yellow" },
  { name: "Plomería", icon: "◉", color: "cat-cyan" },
  { name: "Pintura", icon: "◒", color: "cat-pink" },
  { name: "Transporte", icon: "↗", color: "cat-purple" },
  { name: "Profesionales", icon: "✳", color: "cat-green" },
];

export default function Home() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todos");
  const [kind, setKind] = useState("Todos");
  const [saved, setSaved] = useState<number[]>([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authRole, setAuthRole] = useState("worker");
  const [authMessage, setAuthMessage] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => { setUserEmail(data.session?.user.email ?? null); setUserId(data.session?.user.id ?? null); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => { setUserEmail(session?.user.email ?? null); setUserId(session?.user.id ?? null); });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      if (!supabase || !userId) { setProfile(null); return; }
      setProfileLoading(true);
      setProfileMessage("");
      try {
        const { data: authData } = await supabase.auth.getUser();
        const authUser = authData.user;
        const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
        if (error) throw error;
        if (data) {
          if (active) setProfile(data as Profile);
        } else {
          const fallbackName = String(authUser?.user_metadata?.display_name || authUser?.email?.split("@")[0] || "Usuario LABURO");
          const fallbackRole = ["worker", "professional", "company", "contractor"].includes(String(authUser?.user_metadata?.account_type))
            ? authUser?.user_metadata?.account_type : "worker";
          const { data: created, error: createError } = await supabase.from("profiles")
            .upsert({ id: userId, display_name: fallbackName, account_type: fallbackRole }, { onConflict: "id" })
            .select("*").single();
          if (createError) throw createError;
          if (active) setProfile(created as Profile);
        }
      } catch (error) {
        if (active) setProfileMessage(error instanceof Error ? error.message : "No pudimos cargar tu perfil.");
      } finally {
        if (active) setProfileLoading(false);
      }
    }
    loadProfile();
    return () => { active = false; };
  }, [userId]);

  async function saveProfile() {
    if (!supabase || !userId || !profile) return;
    if (!profile.display_name.trim()) { setProfileMessage("El nombre no puede quedar vacío."); return; }
    setProfileSaving(true);
    setProfileMessage("");
    try {
      const { data, error } = await supabase.from("profiles").update({
        display_name: profile.display_name.trim(),
        account_type: profile.account_type,
        bio: profile.bio.trim(),
        province: profile.province.trim() || "Buenos Aires",
        locality: profile.locality.trim(),
        avatar_url: profile.avatar_url,
      }).eq("id", userId).select("*").single();
      if (error) throw error;
      setProfile(data as Profile);
      setProfileMessage("¡Perfil actualizado correctamente!");
    } catch (error) {
      setProfileMessage(error instanceof Error ? error.message : "No pudimos guardar los cambios.");
    } finally {
      setProfileSaving(false);
    }
  }

  const visibleListings = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("es-AR");
    return listings.filter((item) => {
      const matchesQuery = !normalized || [item.title, item.company, item.location, item.category].some((v) => v.toLocaleLowerCase("es-AR").includes(normalized));
      return matchesQuery && (category === "Todos" || item.category === category) && (kind === "Todos" || item.kind === kind);
    });
  }, [query, category, kind]);

  function openAuth(mode: "login" | "register") {
    setAuthMode(mode); setAuthMessage(""); setAuthOpen(true);
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#"><BrandMark className="brand-mark" /><span>LABURO<span className="brand-dot">.</span></span></a>
        <nav className="top-links"><a className="active" href="#feed">Explorar</a><a href="/express">LABURO EXPRESS</a><a href="#rubros">Rubros</a><a href="#feed">Oportunidades</a><a href="#conoce-laburo">Conocé LABURO</a></nav>
        <div className="top-actions"><button className="publish-top" onClick={() => openAuth("register")}>＋ Publicar</button><button className="login-button" onClick={() => openAuth("login")}>{userEmail ? "Mi cuenta" : "Ingresar"}</button></div>
      </header>

      <section className="market-hero">
        <div className="market-hero-copy">
          <span className="hero-label"><i /> EL TRABAJO SE MUEVE. VOS TAMBIÉN.</span>
          <h1>Hay oportunidades.<br /><em>Salí a encontrarlas.</em></h1>
          <p>Encontrá trabajo, conseguí clientes o conectá con personas para tu próximo proyecto.</p>
          <div className="hero-actions"><a href="#feed" className="hero-cta">Explorar oportunidades <b>↗</b></a><button onClick={() => openAuth("register")}>Quiero publicar <b>＋</b></button></div>
          <div className="hero-proof"><span className="proof-avatars"><i>J</i><i>M</i><i>A</i></span><span>Un lugar para conectar talento y trabajo</span></div>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <div className="visual-glow" />
          <div className="floating-note note-one"><b>✦</b><span><strong>Nuevas oportunidades</strong><small>Tu próximo paso empieza acá</small></span></div>
          <div className="visual-orbit"><div className="visual-core"><BrandMark className="hero-brand-mark" /><small>LABURO</small></div><i className="orbit-dot dot-a">ϟ</i><i className="orbit-dot dot-b">＋</i><i className="orbit-dot dot-c">↗</i></div>
          <div className="floating-note note-two"><b>✓</b><span><strong>Conectá y avanzá</strong><small>Trabajo · Servicios · Proyectos</small></span></div>
        </div>
      </section>

      <section className="market-search">
        <span className="search-symbol">⌕</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscá un oficio, trabajo, servicio o localidad..." aria-label="Buscar oportunidades" />
        <button onClick={() => document.getElementById("feed")?.scrollIntoView({ behavior: "smooth" })}>Buscar <b>→</b></button>
      </section>

      <section className="human-band" aria-label="Una comunidad de trabajo y oportunidades">
        <div className="human-band-copy"><span className="section-kicker">PERSONAS QUE HACEN QUE TODO PASE</span><h2>Detrás de cada trabajo,<br/><em>hay una historia que merece avanzar.</em></h2><p>Un oficio, una idea, una oportunidad. LABURO acerca a quienes necesitan una mano con quienes saben cómo darla.</p><div className="human-band-points"><span>✦ Talento que se encuentra</span><span>♥ Confianza para crecer</span><span>↗ Oportunidades reales</span></div></div>
        <div className="human-photo-grid" aria-hidden="true"><div className="human-photo human-photo-one"><span>Construimos juntos</span></div><div className="human-photo human-photo-two"><span>El valor de tu trabajo</span></div><div className="human-photo human-photo-three"><span>Personas que conectan</span></div><div className="human-photo-sticker">¡Vamos por más! <b>✦</b></div></div>
      </section>

      <section className="learn-section" id="conoce-laburo">
        <div className="learn-heading">
          <div><span className="section-kicker">UNA NUEVA FORMA DE CONECTAR</span><h2>Conocé LABURO</h2><p>Descubrí cómo funciona y cómo puede acercarte a nuevas oportunidades.</p></div>
          <span className="learn-heading-note">MIRÁ · CONOCÉ · CONECTÁ</span>
        </div>
        <div className="learn-feature">
          <div className="learn-player">
            <div className="learn-player-art"><span className="learn-play">▶</span><span className="learn-art-label">LABURO · PRESENTACIÓN</span><strong>Donde el trabajo<br /><em>encuentra oportunidades.</em></strong><small>VIDEO DE PRESENTACIÓN</small></div>
            <div className="learn-player-caption"><span><b>01</b> · Conocé el proyecto</span><span className="learn-coming">Video próximamente</span></div>
          </div>
          <div className="learn-feature-copy"><span className="learn-pill">EMPEZÁ POR ACÁ</span><h3>El trabajo conecta personas. LABURO conecta oportunidades.</h3><p>Un espacio para que trabajadores, profesionales, empresas y contratistas puedan mostrar lo que hacen, encontrar proyectos y generar nuevos contactos.</p><a href="#rubros">Explorar la plataforma <b>↗</b></a></div>
        </div>
        <div className="learn-guides">
          <article className="learn-guide"><span className="learn-guide-number">02</span><div className="learn-guide-icon">✦</div><div><h3>Para trabajadores y profesionales</h3><p>Cómo crear tu perfil, mostrar tu experiencia y encontrar oportunidades.</p><small>GUÍA EN VIDEO · PRÓXIMAMENTE</small></div></article>
          <article className="learn-guide"><span className="learn-guide-number">03</span><div className="learn-guide-icon">▣</div><div><h3>Para empresas y contratistas</h3><p>Cómo publicar búsquedas y conectar con personas para tus proyectos.</p><small>GUÍA EN VIDEO · PRÓXIMAMENTE</small></div></article>
          <article className="learn-guide"><span className="learn-guide-number">04</span><div className="learn-guide-icon">▶</div><div><h3>Aprendé a usar LABURO</h3><p>Tutoriales simples para registrarte, publicar y aprovechar la plataforma.</p><small>TUTORIALES · PRÓXIMAMENTE</small></div></article>
        </div>
      </section>

      <div className="market-layout">
        <div className="main-column">
          <section className="rubros-section" id="rubros">
            <div className="section-heading"><div><span className="section-kicker">EMPEZÁ POR TU RUBRO</span><h2>¿Qué estás buscando?</h2></div><span className="subtle-link">Explorá oportunidades por categoría ↗</span></div>
            <div className="rubros-grid">{categories.map((cat) => <button key={cat.name} className="rubro-tile" onClick={() => { setCategory(cat.name); document.getElementById("feed")?.scrollIntoView({ behavior: "smooth" }); }}><span className={`rubro-icon ${cat.color}`}>{cat.icon}</span><strong>{cat.name}</strong><span className="tile-arrow">↗</span></button>)}</div>
          </section>

          <section className="seo-copy" aria-labelledby="seo-heading">
            <span className="section-kicker">TRABAJO Y SERVICIOS EN UN MISMO LUGAR</span>
            <h2 id="seo-heading">Encontrá trabajo y profesionales de oficios en Argentina</h2>
            <p>LABURO es una plataforma para conectar a personas que buscan oportunidades laborales con trabajadores independientes, profesionales, empresas y contratistas. Explorá rubros como albañilería, electricidad, plomería, pintura, carpintería, herrería, mantenimiento y otros servicios.</p>
            <p>Si ofrecés un oficio, podés crear tu perfil profesional y mostrar qué trabajos realizás. Si necesitás resolver una tarea, LABURO EXPRESS te permite buscar profesionales por especialidad y localidad. LABURO nace con alcance nacional: personas de cualquier provincia pueden registrarse, publicar oportunidades y buscar servicios. La disponibilidad concreta depende de los profesionales y avisos publicados en cada localidad.</p>
            <a href="/express">Conocé LABURO EXPRESS y buscá profesionales <b>↗</b></a>
          </section>

          <section className="feed-section" id="feed">
            <div className="feed-heading"><div><span className="section-kicker">LO QUE ESTÁ PASANDO</span><h2>Oportunidades recientes</h2><p>Publicaciones para conectar con trabajo real.</p></div><button className="feed-publish" onClick={() => openAuth("register")}>＋ Crear publicación</button></div>
            <div className="feed-toolbar"><div className="feed-tabs">{["Todos", "Empleo", "Servicio", "Contrato"].map((item) => <button key={item} className={kind === item ? "feed-tab active" : "feed-tab"} onClick={() => setKind(item)}>{item === "Todos" ? "Todo" : item + "s"}</button>)}</div><span>{visibleListings.length} avisos</span></div>
            <div className="feed-list">{visibleListings.map((item) => <article className="feed-card" key={item.id}>
              <div className="feed-card-head"><span className={`company-avatar ${item.color}`}>{item.initials}</span><div className="feed-author"><strong>{item.company}</strong><span>{item.location}, Buenos Aires · {item.time}</span></div><button className={saved.includes(item.id) ? "save-button saved" : "save-button"} onClick={() => setSaved((s) => s.includes(item.id) ? s.filter((x) => x !== item.id) : [...s, item.id])}>{saved.includes(item.id) ? "♥" : "♡"}</button></div>
              <div className="feed-card-body"><span className={`kind-tag ${item.kind.toLowerCase()}`}>{item.kind}</span><h3>{item.title}</h3><p>{item.detail}</p><div className="feed-tags"><span>⌖ {item.location}</span><span>▦ {item.category}</span></div></div>
              <div className="feed-card-foot"><span className="demo-note">Aviso de demostración</span><button onClick={() => alert("Esta publicación es un ejemplo. Estamos preparando los avisos reales y las postulaciones conectadas a tu cuenta.")}>Ver oportunidad <b>→</b></button></div>
            </article>)}</div>
            {visibleListings.length === 0 && <div className="empty-state"><h3>No encontramos resultados</h3><p>Probá con otra búsqueda o categoría.</p><button onClick={() => { setQuery(""); setCategory("Todos"); setKind("Todos"); }}>Limpiar filtros</button></div>}
          </section>
        </div>

        <aside className="side-column">
          <section className="side-card side-join"><span className="side-spark">✦</span><span className="section-kicker">TU PRÓXIMA OPORTUNIDAD</span><h3>Tu talento merece ser visto.</h3><p>Creá tu perfil y empezá a conectar con personas y proyectos.</p><button onClick={() => openAuth("register")}>Crear mi cuenta ↗</button><small>Para trabajadores, profesionales y empresas.</small></section>
          <section className="side-card side-zone"><span className="section-kicker">CERCA TUYO</span><h3>En toda Argentina</h3><p>Una red nacional que crece con cada trabajador, empresa y cliente que se suma.</p><div className="zone-list"><span>Buenos Aires</span><span>Córdoba</span><span>Santa Fe</span><span>Mendoza</span><span>Entre Ríos</span><span>Y todas las provincias</span></div></section>
          <section className="side-card side-how"><span className="section-kicker">ASÍ DE SIMPLE</span><div><b>01</b><span><strong>Encontrá</strong><small>Explorá trabajos y servicios.</small></span></div><div><b>02</b><span><strong>Conectá</strong><small>Contactá con quien necesitás.</small></span></div><div><b>03</b><span><strong>Avanzá</strong><small>Hacé crecer tu próximo proyecto.</small></span></div></section>
        </aside>
      </div>

      {authOpen && <div className="auth-overlay" onClick={() => setAuthOpen(false)}><section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title" onClick={(e) => e.stopPropagation()}><button className="auth-close" onClick={() => setAuthOpen(false)} aria-label="Cerrar">×</button>
        {userEmail ? <><span className="section-kicker">TU ESPACIO EN LABURO</span><h2 id="auth-title">Mi perfil</h2><p className="auth-intro">Cuenta: {userEmail}</p>{profileLoading && <p className="auth-message">Cargando tu perfil...</p>}{profile && <div className="profile-form"><label className="auth-label">Nombre o nombre del negocio</label><input className="auth-input" value={profile.display_name} onChange={(e) => setProfile({ ...profile, display_name: e.target.value })} /><label className="auth-label">Tipo de cuenta</label><select className="auth-input" value={profile.account_type} onChange={(e) => setProfile({ ...profile, account_type: e.target.value as Profile["account_type"] })}><option value="worker">Trabajador independiente</option><option value="professional">Profesional</option><option value="company">Empresa</option><option value="contractor">Contratista</option></select><label className="auth-label">Presentación</label><textarea className="auth-input profile-textarea" value={profile.bio || ""} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} placeholder="Contá qué hacés, qué experiencia tenés y qué oportunidades buscás." rows={4} /><label className="auth-label">Provincia</label><input className="auth-input" value={profile.province || ""} onChange={(e) => setProfile({ ...profile, province: e.target.value })} /><label className="auth-label">Localidad</label><input className="auth-input" value={profile.locality || ""} onChange={(e) => setProfile({ ...profile, locality: e.target.value })} placeholder="Ej.: Morón, Merlo, Ituzaingó..." /><button className="auth-submit" disabled={profileSaving} onClick={saveProfile}>{profileSaving ? "Guardando..." : "Guardar mi perfil"}</button></div>}{profileMessage && <p className="auth-message">{profileMessage}</p>}<button className="profile-logout" onClick={async () => { if (supabase) await supabase.auth.signOut(); setProfile(null); setAuthOpen(false); }}>Cerrar sesión</button></> : <>
          <span className="section-kicker">BIENVENIDO A LABURO</span><h2 id="auth-title">{authMode === "login" ? "Ingresá a tu cuenta" : "Creá tu cuenta"}</h2><p className="auth-intro">{authMode === "login" ? "Volvé a conectar con nuevas oportunidades." : "Empezá a construir nuevas oportunidades."}</p>
          {authMode === "register" && <><label className="auth-label">Nombre o nombre del negocio</label><input className="auth-input" value={authName} onChange={(e) => setAuthName(e.target.value)} placeholder="Cómo querés aparecer en LABURO" /><label className="auth-label">Tipo de cuenta</label><select className="auth-input" value={authRole} onChange={(e) => setAuthRole(e.target.value)}><option value="worker">Trabajador independiente</option><option value="professional">Profesional</option><option value="company">Empresa</option><option value="contractor">Contratista</option></select></>}
          <label className="auth-label">Correo electrónico</label><input className="auth-input" type="email" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} placeholder="tu correo electrónico" /><label className="auth-label">Contraseña</label><input className="auth-input" type="password" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} placeholder="Mínimo 8 caracteres" />
          {authMessage && <p className="auth-message">{authMessage}</p>}<button className="auth-submit" disabled={authBusy || !supabase} onClick={async () => { if (!supabase) { setAuthMessage("La conexión todavía no está disponible."); return; } if (!authEmail.trim() || authPassword.length < 8 || (authMode === "register" && !authName.trim())) { setAuthMessage("Completá los datos. La contraseña debe tener al menos 8 caracteres."); return; } setAuthBusy(true); setAuthMessage(""); try { if (authMode === "register") { const { data, error } = await supabase.auth.signUp({ email: authEmail.trim(), password: authPassword, options: { emailRedirectTo: `${window.location.origin}/auth/callback`, data: { display_name: authName.trim(), account_type: authRole } } }); if (error) throw error; setAuthMessage(data.session ? "¡Tu cuenta fue creada y ya ingresaste!" : "¡Registro iniciado! Revisá tu correo para confirmar la cuenta y después ingresá."); } else { const { error } = await supabase.auth.signInWithPassword({ email: authEmail.trim(), password: authPassword }); if (error) throw error; setAuthOpen(false); } } catch (error) { setAuthMessage(error instanceof Error ? error.message : "No pudimos completar la operación."); } finally { setAuthBusy(false); } }}>{authBusy ? "Procesando..." : authMode === "login" ? "Ingresar" : "Crear cuenta"}</button>
          <p className="auth-switch">{authMode === "login" ? "¿Todavía no tenés cuenta?" : "¿Ya tenés cuenta?"} <button onClick={() => { setAuthMode(authMode === "login" ? "register" : "login"); setAuthMessage(""); }}>{authMode === "login" ? "Registrate" : "Ingresá"}</button></p>
          {authMode === "login" && <button className="auth-switch" type="button" disabled={authBusy || !supabase} onClick={async () => { if (!supabase) return; if (!authEmail.trim()) { setAuthMessage("Escribí tu correo electrónico para reenviar la confirmación."); return; } setAuthBusy(true); setAuthMessage(""); try { setAuthMessage("Solicitando un nuevo correo de confirmación..."); const resendResult = await Promise.race([supabase.auth.resend({ type: "signup", email: authEmail.trim(), options: { emailRedirectTo: `${window.location.origin}/auth/callback` } }), new Promise<never>((_, reject) => setTimeout(() => reject(new Error("La solicitud está tardando demasiado. Revisaremos la conexión de correo de Supabase.")), 15000))]); if (resendResult.error) throw resendResult.error; setAuthMessage("Solicitud enviada a Supabase. Si la cuenta sigue pendiente de confirmación, el correo debería llegar. Revisá Spam y Correo no deseado."); } catch (error) { setAuthMessage(error instanceof Error ? error.message : "No pudimos reenviar el correo. Esperá unos minutos e intentá otra vez."); } finally { setAuthBusy(false); } }}>{authBusy ? "Solicitando..." : "No recibí el correo · Reenviar confirmación"}</button>}
          {authMode === "login" && <button className="auth-switch" type="button" disabled={authBusy || !supabase} onClick={async () => { if (!supabase) return; if (!authEmail.trim()) { setAuthMessage("Primero escribí tu correo electrónico."); return; } setAuthBusy(true); setAuthMessage("Solicitando enlace para cambiar tu contraseña..."); try { const { error } = await supabase.auth.resetPasswordForEmail(authEmail.trim(), { redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password` }); if (error) throw error; setAuthMessage("Si existe una cuenta con ese correo, recibirás un enlace para crear una contraseña nueva. Revisá también Spam."); } catch (error) { setAuthMessage(error instanceof Error ? error.message : "No pudimos solicitar el cambio de contraseña."); } finally { setAuthBusy(false); } }}>{authBusy ? "Procesando..." : "Olvidé mi contraseña · Recuperar acceso"}</button>}
        </>}{!supabase && <p className="auth-message">La conexión con Supabase aún no está configurada.</p>}</section></div>}

      <footer className="footer"><a className="brand" href="#"><span className="brand-mark">L</span><span>LABURO<span className="brand-dot">.</span></span></a><span>Donde el trabajo encuentra oportunidades.</span><span>© 2026 LABURO · Proyecto en desarrollo</span><span className="footer-credit">Desarrollada por <a href="https://brightforge-digital-agency.vercel.app/" target="_blank" rel="noopener noreferrer">BrightForge</a></span></footer>
      <div className="prototype-banner">VERSIÓN DE DESARROLLO · Las publicaciones visibles son ejemplos y todavía no son oportunidades reales.</div>
    </main>
  );
}
