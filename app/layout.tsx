import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LABURO | Donde el trabajo encuentra oportunidades",
  description:
    "Conectamos trabajadores, profesionales, empresas y clientes en un solo lugar.",
  applicationName: "LABURO",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-AR">
      <body>{children}</body>
    </html>
  );
}
