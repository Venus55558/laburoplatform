"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState("Confirmando tu correo electrónico...");

  useEffect(() => {
    let active = true;

    async function completeConfirmation() {
      if (!supabase) {
        setMessage("No pudimos conectar con LABURO. Volvé a intentarlo más tarde.");
        return;
      }

      try {
        const url = new URL(window.location.href);
        const code = url.searchParams.get("code");
        const access_token = url.hash.match(/(?:^|&)access_token=([^&]+)/)?.[1];
        const refresh_token = url.hash.match(/(?:^|&)refresh_token=([^&]+)/)?.[1];

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        } else if (access_token && refresh_token) {
          const { error } = await supabase.auth.setSession({
            access_token: decodeURIComponent(access_token),
            refresh_token: decodeURIComponent(refresh_token),
          });
          if (error) throw error;
        } else {
          const errorDescription = url.searchParams.get("error_description");
          if (errorDescription) throw new Error(errorDescription.replace(/\+/g, " "));
          throw new Error("El enlace no contiene un código de confirmación válido. Solicitá un nuevo correo.");
        }

        if (!active) return;
        setMessage("¡Correo confirmado! Ya podés entrar a LABURO.");
        const next = url.searchParams.get("next");
        window.setTimeout(() => router.replace(next === "/auth/reset-password" ? next : "/"), 1200);
      } catch (error) {
        if (!active) return;
        setMessage(error instanceof Error ? error.message : "No pudimos confirmar el correo. Solicitá un nuevo enlace.");
      }
    }

    completeConfirmation();
    return () => { active = false; };
  }, [router]);

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#080b0a", color: "#f4f7f5", textAlign: "center" }}>
      <section style={{ maxWidth: 440, padding: 32, border: "1px solid #8fdb00", borderRadius: 20, background: "#111715" }}>
        <p style={{ color: "#b7ff00", letterSpacing: ".12em", fontWeight: 700 }}>LABURO</p>
        <h1 style={{ fontSize: 26, margin: "12px 0" }}>Confirmación de cuenta</h1>
        <p style={{ lineHeight: 1.6 }}>{message}</p>
        <a href="/" style={{ display: "inline-block", marginTop: 20, color: "#b7ff00" }}>Volver a LABURO</a>
      </section>
    </main>
  );
}
