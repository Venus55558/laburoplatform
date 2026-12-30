import { NextResponse } from "next/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const statuses = ["received", "in_review", "answered", "closed"];
async function authorize(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const admins = (process.env.LABURO_ADMIN_EMAILS || "").split(",").map(v => v.trim().toLowerCase()).filter(Boolean);
  if (!token || !url || !anon || !service || !admins.length) return { error: NextResponse.json({ error: "Panel no configurado o sesión ausente." }, { status: 503 }) };
  const auth = await fetch(url + "/auth/v1/user", { headers: { apikey: anon, Authorization: "Bearer " + token }, cache: "no-store" });
  if (!auth.ok) return { error: NextResponse.json({ error: "Iniciá sesión nuevamente." }, { status: 401 }) };
  const user = await auth.json();
  if (!user?.id || !admins.includes(String(user.email || "").toLowerCase())) return { error: NextResponse.json({ error: "No tenés permisos para administrar LABURO." }, { status: 403 }) };
  return { url, service };
}
export async function GET(request: Request) {
  try {
    const auth = await authorize(request); if ("error" in auth) return auth.error;
    const response = await fetch(auth.url + "/rest/v1/platform_complaints?select=id,user_id,topic,subject,details,contact,status,created_at,updated_at&order=created_at.desc&limit=200", { headers: { apikey: auth.service, Authorization: "Bearer " + auth.service }, cache: "no-store" });
    const data = await response.json();
    if (!response.ok) return NextResponse.json({ error: "No se pudieron cargar los reportes. Verificá la tabla de soporte en Supabase." }, { status: 502 });
    return NextResponse.json({ complaints: data });
  } catch { return NextResponse.json({ error: "Error interno al cargar los reportes." }, { status: 500 }); }
}
export async function PATCH(request: Request) {
  try {
    const auth = await authorize(request); if (auth.error) return auth.error;
    const body = await request.json().catch(() => ({}));
    const id = String(body?.id || ""); const status = String(body?.status || "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id) || !statuses.includes(status)) return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
    const response = await fetch(auth.url + "/rest/v1/platform_complaints?id=eq." + encodeURIComponent(id), { method: "PATCH", headers: { apikey: auth.service, Authorization: "Bearer " + auth.service, "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify({ status, updated_at: new Date().toISOString() }), cache: "no-store" });
    const rows = await response.json();
    if (!response.ok || !Array.isArray(rows) || !rows.length) return NextResponse.json({ error: "No se pudo actualizar el reporte." }, { status: 502 });
    return NextResponse.json({ complaint: rows[0] });
  } catch { return NextResponse.json({ error: "Error interno al actualizar el reporte." }, { status: 500 }); }
}