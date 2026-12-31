"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("Abrí esta pantalla desde el enlace que recibiste por correo.");
  const [busy, setBusy] = useState(false);

  async function savePassword() {
    if (!supabase) { setMessage("No pudimos conectar con LABURO."); return; }
    if (password.length < 8) { setMessage("La contraseña debe tener al menos 8 caracteres."); return; }
    if (password !== confirm) { setMessage("Las contraseñas no coinciden."); return; }
    setBusy(true);
    setMessage("Validando el enlace y actualizando tu contraseña...");
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session) throw new Error("El enlace no está activo o venció. Solicitá uno nuevo desde Ingresar.");

      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;

      // Confirm the new password against Supabase before telling the user it worked.
      const { error: loginError } = await supabase.auth.signInWithPassword({
        email: session.user.email ?? "",
        password,
      });
      if (loginError) {
        throw new Error("Supabase no pudo validar la contraseña nueva. Volvé a solicitar el enlace y probá otra vez.");
      }

      setMessage("¡Contraseña guardada y comprobada! Ya podés ingresar a LABURO.");
      window.setTimeout(() => router.replace("/"), 1800);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No pudimos actualizar la contraseña.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#080b0a", color: "#f4f7f5" }}>
      <section style={{ width: "100%", maxWidth: 440, padding: 30, border: "1px solid #b7ff00", borderRadius: 20, background: "#111715" }}>
        <p style={{ color: "#b7ff00", letterSpacing: ".12em", fontWeight: 800 }}>LABURO</p>
        <h1 style={{ fontSize: 27, margin: "12px 0" }}>Crear contraseña nueva</h1>
        <p style={{ color: "#c7ced0", lineHeight: 1.6 }}>Elegí una contraseña de al menos 8 caracteres para recuperar tu acceso.</p>
        <label htmlFor="new-password" style={{ display: "block", marginTop: 20, marginBottom: 7 }}>Nueva contraseña</label>
        <input id="new-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} style={{ width: "100%", padding: 13, borderRadius: 10, border: "1px solid #899397", background: "#080b0a", color: "#fff" }} />
        <label htmlFor="confirm-password" style={{ display: "block", marginTop: 15, marginBottom: 7 }}>Repetir contraseña</label>
        <input id="confirm-password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} style={{ width: "100%", padding: 13, borderRadius: 10, border: "1px solid #899397", background: "#080b0a", color: "#fff" }} />
        <button type="button" disabled={busy} onClick={savePassword} style={{ width: "100%", marginTop: 22, padding: 14, border: 0, borderRadius: 11, background: "#b7ff00", color: "#080b0a", fontWeight: 800 }}>{busy ? "Guardando y comprobando..." : "Guardar contraseña nueva"}</button>
        <p role="status" style={{ marginTop: 16, color: "#c7ced0", lineHeight: 1.5 }}>{message}</p>
        <a href="/" style={{ display: "inline-block", marginTop: 12, color: "#b7ff00" }}>Volver a LABURO</a>
      </section>
    </main>
  );
}
