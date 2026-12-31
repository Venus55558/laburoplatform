"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState("Verificando el enlace de acceso...");

  useEffect(() => {
    let active = true;

    async function finishAuth() {
      if (!supabase) {
        setMessage("No pudimos conectar con LABURO. Volvé a intentarlo más tarde.");
        return;
      }

      try {
        const url = new URL(window.location.href);
        const code = url.searchParams.get("code");
        const tokenHash = url.searchParams.get("token_hash");
        const type = url.searchParams.get("type");
        const next = url.searchParams.get("next");
        const destination = next === "/auth/reset-password" ? next : "/";

        const errorDescription =
          url.searchParams.get("error_description") ||
          url.searchParams.get("error");
        if (errorDescription) {
          throw new Error(errorDescription.replace(/\\+/g, " "));
        }

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        } else if (tokenHash && (type === "recovery" || type === "signup" || type === "email")) {
          const { error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: type as "recovery" | "signup" | "email",
          });
          if (error) throw error;
        } else {
          const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
          const accessToken = hash.get("access_token");
          const refreshToken = hash.get("refresh_token");
          if (accessToken && refreshToken) {
            const { error } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (error) throw error;
          } else {
            throw new Error("El enlace no pudo validarse. Solicitá uno nuevo desde LABURO.");
          }
        }

        if (!active) return;
        if (destination === "/auth/reset-password") {
          setMessage("¡Enlace verificado! Abriendo la pantalla para crear tu contraseña...");
        } else {
          setMessage("¡Correo confirmado! Ya podés entrar a LABURO.");
        }
        window.setTimeout(() => router.replace(destination), 700);
      } catch (error) {
        if (!active) return;
        setMessage(error instanceof Error ? error.message : "No pudimos validar el enlace. Solicitá uno nuevo.");
      }
    }

    finishAuth();
    return () => { active = false; };
  }, [router]);

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#080b0a", color: "#f4f7f5", textAlign: "center" }}>
      <section style={{ width: "100%", maxWidth: 440, padding: 32, border: "1px solid #b7ff00", borderRadius: 20, background: "#111715" }}>
        <p style={{ color: "#b7ff00", letterSpacing: ".12em", fontWeight: 700 }}>LABURO</p>
        <h1 style={{ fontSize: 26, margin: "12px 0" }}>Verificación de acceso</h1>
        <p style={{ lineHeight: 1.6 }}>{message}</p>
        <a href="/" style={{ display: "inline-block", marginTop: 20, color: "#b7ff00" }}>Volver a LABURO</a>
      </section>
    </main>
  );
}
