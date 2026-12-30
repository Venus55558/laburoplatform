import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

function validSignature(request: Request, dataId: string) {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  const signature = request.headers.get("x-signature") || "";
  const requestId = request.headers.get("x-request-id") || "";
  if (!secret || !signature || !requestId || !dataId) return false;
  const parts = Object.fromEntries(signature.split(",").map(part => {
    const [key, ...value] = part.trim().split("=");
    return [key, value.join("=")];
  }));
  if (!parts.ts || !parts.v1) return false;
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${parts.ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");
  const received = Buffer.from(parts.v1, "hex");
  const calculated = Buffer.from(expected, "hex");
  return received.length === calculated.length && timingSafeEqual(received, calculated);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const url = new URL(request.url);
    const dataId = String(body?.data?.id || url.searchParams.get("data.id") || "");
    if (!validSignature(request, dataId)) return NextResponse.json({ error: "Firma inválida." }, { status: 401 });

    const mpToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!mpToken || !supabaseUrl || !serviceKey) return NextResponse.json({ error: "Webhook no configurado." }, { status: 503 });

    const paymentResponse = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(dataId)}`, {
      headers: { Authorization: `Bearer ${mpToken}` }, cache: "no-store"
    });
    const subscription = await paymentResponse.json();
    if (!paymentResponse.ok || !subscription.external_reference) return NextResponse.json({ error: "No se pudo verificar la suscripción." }, { status: 400 });

    const userId = String(subscription.external_reference);
    const plan = subscription.metadata?.plan === "pro" || String(subscription.reason || "").toUpperCase().includes("PRO") ? "pro" : "basic";
    const status = String(subscription.status || "pending");
    const dbHeaders = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" };
    const membershipResponse = await fetch(`${supabaseUrl}/rest/v1/professional_memberships?on_conflict=user_id`, {
      method: "POST", headers: dbHeaders,
      body: JSON.stringify({ user_id: userId, mercadopago_preapproval_id: String(subscription.id), plan, status, next_payment_date: subscription.next_payment_date || null, updated_at: new Date().toISOString() }),
      cache: "no-store"
    });
    if (!membershipResponse.ok) return NextResponse.json({ error: "No se pudo guardar el estado de la membresía." }, { status: 502 });

    if (status === "authorized") {
      await fetch(`${supabaseUrl}/rest/v1/professional_services?user_id=eq.${encodeURIComponent(userId)}`, {
        method: "PATCH", headers: { ...dbHeaders, Prefer: "return=minimal" },
        body: JSON.stringify({ plan, active: true, updated_at: new Date().toISOString() }), cache: "no-store"
      });
    } else if (["cancelled", "paused", "rejected"].includes(status)) {
      await fetch(`${supabaseUrl}/rest/v1/professional_services?user_id=eq.${encodeURIComponent(userId)}`, {
        method: "PATCH", headers: { ...dbHeaders, Prefer: "return=minimal" },
        body: JSON.stringify({ active: false, updated_at: new Date().toISOString() }), cache: "no-store"
      });
    }
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "No pudimos procesar la notificación." }, { status: 500 });
  }
}
