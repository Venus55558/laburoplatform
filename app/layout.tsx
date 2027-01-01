import type { Metadata } from "next";
import "./globals.css";
import type { Viewport } from "next";
import PWARegister from "@/components/PWARegister";
import PWAInstallPrompt from "@/components/PWAInstallPrompt";

const siteUrl = "https://laburoplatform.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "LABURO | Encontrá trabajo, oficios y profesionales en Argentina",
    template: "%s | LABURO",
  },
  description:
    "Conectá con trabajadores, profesionales, empresas y clientes en Argentina. Encontrá albañiles, electricistas, plomeros, pintores, servicios y nuevas oportunidades laborales.",
  applicationName: "LABURO",
  appleWebApp: { capable: true, title: "LABURO", statusBarStyle: "black-translucent" },
  manifest: "/manifest.webmanifest",
  icons: { icon: "/laburo-icon.svg", shortcut: "/laburo-icon.svg" },
  keywords: [
    "trabajo en Argentina",
    "buscar trabajo",
    "oficios",
    "trabajadores",
    "profesionales",
    "albañiles",
    "electricistas",
    "plomeros",
    "pintores",
    "servicios a domicilio",
    "contratistas",
    "empleos",
    "LABURO",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "es_AR",
    url: siteUrl,
    siteName: "LABURO",
    title: "LABURO | Trabajo, oficios y oportunidades",
    description:
      "Encontrá trabajo, conseguí clientes y conectá con profesionales y empresas en Argentina.",
  },
  twitter: {
    card: "summary_large_image",
    title: "LABURO | Trabajo, oficios y oportunidades",
    description:
      "Una plataforma para conectar trabajadores, profesionales, empresas y clientes en Argentina.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#080b0a",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${siteUrl}/#website`,
    name: "LABURO",
    url: siteUrl,
    description:
      "Plataforma argentina para conectar trabajadores, profesionales, empresas y clientes con oportunidades laborales y servicios.",
    inLanguage: "es-AR",
  };

  return (
    <html lang="es-AR">
      <body>
        <PWARegister />
        <PWAInstallPrompt />
        {children}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
        />
      </body>
    </html>
  );
}
