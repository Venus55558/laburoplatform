import type { Metadata } from "next";

const siteUrl = "https://laburoplatform.vercel.app";

export const metadata: Metadata = {
  title: "LABURO EXPRESS | Encontrá profesionales de oficios en Argentina",
  description:
    "Buscá profesionales de albañilería, electricidad, plomería, pintura y otros oficios por localidad o provincia. Consultá perfiles, experiencia y disponibilidad en LABURO EXPRESS.",
  alternates: { canonical: "/express" },
  openGraph: {
    type: "website",
    locale: "es_AR",
    url: `${siteUrl}/express`,
    siteName: "LABURO",
    title: "LABURO EXPRESS | Profesionales y servicios en Argentina",
    description:
      "Conectá con profesionales de oficios. Explorá perfiles por especialidad y localidad y enviá solicitudes de servicio.",
  },
  twitter: {
    card: "summary",
    title: "LABURO EXPRESS | Profesionales de oficios en Argentina",
    description:
      "Encontrá profesionales por oficio y localidad. Conocé sus perfiles y solicitá servicios.",
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${siteUrl}/express#webpage`,
      url: `${siteUrl}/express`,
      name: "LABURO EXPRESS | Profesionales de oficios en Argentina",
      description:
        "Sección de LABURO para buscar profesionales por oficio, localidad y provincia y enviar solicitudes de servicio.",
      inLanguage: "es-AR",
      isPartOf: { "@id": `${siteUrl}/#website` },
      breadcrumb: { "@id": `${siteUrl}/express#breadcrumb` },
    },
    {
      "@type": "Service",
      "@id": `${siteUrl}/express#service`,
      name: "Conexión con profesionales de oficios",
      serviceType: "Búsqueda y contacto con profesionales de servicios",
      description:
        "Plataforma digital que permite explorar perfiles profesionales por especialidad y ubicación y enviar solicitudes de servicio.",
      areaServed: { "@type": "Country", name: "Argentina" },
      provider: { "@type": "Organization", name: "LABURO", url: siteUrl },
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${siteUrl}/express#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Inicio", item: siteUrl },
        { "@type": "ListItem", position: 2, name: "LABURO EXPRESS", item: `${siteUrl}/express` },
      ],
    },
  ],
};

export default function ExpressLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      {children}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
    </>
  );
}
