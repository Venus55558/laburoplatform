import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "LABURO EXPRESS | Encontrá electricistas, plomeros y trabajadores cerca",
  description:
    "Buscá profesionales y oficios en toda Argentina con LABURO EXPRESS. Encontrá electricistas, plomeros, albañiles, gasistas, pintores y más por localidad y provincia. Contactá trabajadores disponibles.",
  alternates: { canonical: "/express" },
  openGraph: {
    type: "website",
    locale: "es_AR",
    url: "https://laburoplatform.vercel.app/express",
    siteName: "LABURO",
    title: "LABURO EXPRESS | Profesionales y oficios cerca tuyo",
    description:
      "Encontrá electricistas, plomeros, albañiles y profesionales disponibles en cualquier provincia de Argentina.",
  },
};

export default function ExpressLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
