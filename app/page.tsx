"use client";

import { useMemo, useState } from "react";

type Listing = {
  id: number;
  title: string;
  company: string;
  location: string;
  category: string;
  kind: "Empleo" | "Servicio" | "Contrato";
  detail: string;
  initials: string;
  color: string;
  featured?: boolean;
};

const listings: Listing[] = [
  {
    id: 1,
    title: "Buscamos albañiles para obra",
    company: "Constructora del Oeste",
    location: "Morón, Buenos Aires",
    category: "Construcción",
    kind: "Empleo",
    detail: "Incorporación para proyecto. Condiciones y remuneración a confirmar.",
    initials: "CO",
    color: "blue",
    featured: true,
  },
  {
    id: 2,
    title: "Instalaciones eléctricas domiciliarias",
    company: "Servicio profesional",
    location: "Merlo, Buenos Aires",
    category: "Electricidad",
    kind: "Servicio",
    detail: "Solicitudes de instalaciones, reparaciones y mantenimiento.",
    initials: "SP",
    color: "cyan",
  },
  {
    id: 3,
    title: "Contratista busca equipo de plomería",
    company: "Grupo de obras",
    location: "Ramos Mejía, Buenos Aires",
    category: "Plomería",
    kind: "Contrato",
    detail: "Equipo con experiencia para trabajos por proyecto.",
    initials: "GO",
    color: "purple",
  },
  {
    id: 4,
    title: "Se busca pintor para departamento",
    company: "Cliente particular",
    location: "Ituzaingó, Buenos Aires",
    category: "Pintura",
    kind: "Empleo",
    detail: "Trabajo puntual. Alcance, fecha y presupuesto a conversar.",
    initials: "CP",
    color: "orange",
  },
];

const categories = ["Todos", "Construcción", "Electricidad", "Plomería", "Pintura", "Transporte", "Profesionales"];
const kinds = ["Todos", "Empleo", "Servicio", "Contrato"];

export default function Home() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todos");
  const [kind, setKind] = useState("Todos");
  const [saved, setSaved] = useState<number[]>([]);

  const visibleListings = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("es-AR");
    return listings.filter((item) => {
      const matchesQuery = !normalized || [item.title, item.company, item.location, item.category]
        .some((value) => value.toLocaleLowerCase("es-AR").includes(normalized));
      return matchesQuery && (category === "Todos" || item.category === category) && (kind === "Todos" || item.kind === kind);
    });
  }, [query, category, kind]);

  function toggleSaved(id: number) {
    setSaved((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="LABURO inicio">
          <span className="brand-mark">L</span>
          <span>LABURO<span className="brand-dot">.</span></span>
        </a>
        <nav className="top-links" aria-label="Navegación principal">
          <a className="active" href="#oportunidades">Inicio</a>
          <a href="#oportunidades">Oportunidades</a>
          <a href="#como-funciona">Cómo funciona</a>
        </nav>
        <button className="login-button" type="button" onClick={() => alert("El acceso con cuenta se habilitará al conectar la autenticación.")}>Ingresar</button>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow"><span className="live-dot" /> OPORTUNIDADES CERCA TUYO</span>
          <h1>Tu próximo trabajo<br /><span>empieza acá.</span></h1>
          <p>Conectamos personas que buscan oportunidades con quienes necesitan talento y buenos servicios.</p>
          <a className="hero-cta" href="#oportunidades">Explorar oportunidades <span>→</span></a>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="hero-card card-back"><span className="mini-icon">✓</span><span><b>Una oportunidad</b><small>puede cambiarlo todo</small></span></div>
          <div className="hero-symbol"><span>L</span><i>+</i></div>
          <div className="hero-card card-front"><span className="avatar-stack"><i>J</i><i>M</i><i>A</i></span><span><b>Personas conectadas</b><small>Trabajo · Servicios · Proyectos</small></span></div>
        </div>
      </section>

      <section className="search-panel" aria-label="Buscar oportunidades">
        <div className="search-field">
          <span className="search-icon">⌕</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="¿Qué trabajo, servicio u oficio buscás?" aria-label="Buscar por trabajo, servicio, oficio o localidad" />
          {query && <button className="clear-search" onClick={() => setQuery("")} aria-label="Borrar búsqueda">×</button>}
        </div>
        <button className="search-button" onClick={() => document.getElementById("oportunidades")?.scrollIntoView({ behavior: "smooth" })}>Buscar oportunidades</button>
      </section>

      <section className="content-section" id="oportunidades">
        <div className="section-heading">
          <div><span className="section-kicker">CONECTÁ CON LO QUE SIGUE</span><h2>Oportunidades para vos</h2><p>Explorá publicaciones de tu zona.</p></div>
          <span className="zone-pill"><span>⌖</span> Zona Oeste · Buenos Aires</span>
        </div>

        <div className="category-row" aria-label="Filtrar por rubro">
          {categories.map((item) => <button key={item} className={category === item ? "category-chip selected" : "category-chip"} onClick={() => setCategory(item)}>{item}</button>)}
        </div>
        <div className="filter-row" aria-label="Tipo de publicación">
          <span>Mostrar:</span>
          {kinds.map((item) => <button key={item} className={kind === item ? "kind-filter selected" : "kind-filter"} onClick={() => setKind(item)}>{item}</button>)}
          <span className="results-count">{visibleListings.length} publicaciones</span>
        </div>

        <div className="listing-grid">
          {visibleListings.map((item) => (
            <article className="listing-card" key={item.id}>
              <div className="listing-topline"><span className={`kind-tag ${item.kind.toLowerCase()}`}>{item.kind}</span><button className={saved.includes(item.id) ? "save-button saved" : "save-button"} onClick={() => toggleSaved(item.id)} aria-label={saved.includes(item.id) ? "Quitar de guardados" : "Guardar publicación"}>{saved.includes(item.id) ? "♥" : "♡"}</button></div>
              <div className="company-row"><span className={`company-avatar ${item.color}`}>{item.initials}</span><span className="company-name">{item.company}<small>Publicación de ejemplo</small></span></div>
              <h3>{item.title}</h3>
              <p className="listing-detail">{item.detail}</p>
              <div className="listing-meta"><span>⌖ {item.location}</span><span>▦ {item.category}</span></div>
              <div className="listing-footer"><span className="demo-note">Aviso de demostración</span><button onClick={() => alert("Este aviso es ficticio. El detalle y la postulación real se habilitarán cuando conectemos las publicaciones y las cuentas.")}>Ver detalle <span>→</span></button></div>
            </article>
          ))}
        </div>
        {visibleListings.length === 0 && <div className="empty-state"><span>⌕</span><h3>No encontramos resultados</h3><p>Probá con otra palabra o quitá algún filtro.</p><button onClick={() => { setQuery(""); setCategory("Todos"); setKind("Todos"); }}>Limpiar filtros</button></div>}
      </section>

      <section className="how-section" id="como-funciona">
        <div><span className="section-kicker">SIMPLE Y DIRECTO</span><h2>El trabajo conecta personas.</h2><p>LABURO reúne oportunidades, perfiles y conversaciones en un mismo lugar.</p></div>
        <div className="how-steps"><div><b>01</b><strong>Encontrá</strong><span>Buscá por oficio, rubro o localidad.</span></div><div><b>02</b><strong>Conectá</strong><span>Conocé perfiles y conversá en privado.</span></div><div><b>03</b><strong>Avanzá</strong><span>Postulate o publicá lo que necesitás.</span></div></div>
      </section>

      <footer className="footer"><a className="brand" href="#"><span className="brand-mark">L</span><span>LABURO<span className="brand-dot">.</span></span></a><span>Donde el trabajo encuentra oportunidades.</span><span>© 2026 LABURO · Proyecto en desarrollo</span></footer>
      <div className="prototype-banner">VERSIÓN DE DESARROLLO · Las publicaciones son ficticias y todavía no hay cuentas ni postulaciones reales.</div>
    </main>
  );
}
