import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const accessToken = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const mpToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    const body = await request.json().catch(() => ({}));
    const plan = body?.plan === "pro" ? "pro" : body?.plan === "basic" ? "basic" : null;
    const price = Number(plan === "pro" ? process.env.LABURO_PRO_MONTHLY_PRICE_ARS : process.env.LABURO_BASIC_MONTHLY_PRICE_ARS);

    if (!accessToken || !supabaseUrl || !anonKey) return NextResponse.json({ error: "Iniciá sesión para continuar." }, { status: 401 });
    if (!plan) return NextResponse.json({ error: "Elegí una membresía válida." }, { status: 400 });
    if (!mpToken || !siteUrl || !Number.isFinite(price) || price <= 0) {
      return NextResponse.json({ error: "Las membresías todavía no están configuradas. Falta conectar Mercado Pago y definir los precios." }, { status: 503 });
    }

    const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${accessToken}` }, cache: "no-store"
    });
    if (!authResponse.ok) return NextResponse.json({ error: "La sesión venció. Volvé a ingresar." }, { status: 401 });
    const user = await authResponse.json();
    if (!user?.id || !user?.email) return NextResponse.json({ error: "No pudimos validar tu cuenta." }, { status: 401 });

    const profileResponse = await fetch(`${supabaseUrl}/rest/v1/profiles?select=account_type&id=eq.${encodeURIComponent(user.id)}&limit=1`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${accessToken}` }, cache: "no-store"
    });
    const profiles = await profileResponse.json();
    if (!profileResponse.ok || !Array.isArray(profiles) || !profiles.length || !["worker", "professional"].includes(profiles[0].account_type)) {
      return NextResponse.json({ error: "Las membresías están destinadas a trabajadores y profesionales que ofrecen servicios." }, { status: 403 });
    }

    const currentMembershipResponse = await fetch(`${supabaseUrl}/rest/v1/professional_memberships?select=status,plan&user_id=eq.${encodeURIComponent(user.id)}&limit=1`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${accessToken}` }, cache: "no-store"
    });
    const currentMembership = await currentMembershipResponse.json();
    if (currentMembershipResponse.ok && Array.isArray(currentMembership) && currentMembership[0]?.status === "authorized") {
      return NextResponse.json({ error: "Ya tenés una membresía activa. Para evitar cobros duplicados, primero debés cancelarla antes de cambiar de plan." }, { status: 409 });
    }

    const mpResponse = await fetch("https://api.mercadopago.com/preapproval", {
      method: "POST",
      headers: { Authorization: `Bearer ${mpToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        reason: plan === "pro" ? "Membresía mensual LABURO PRO" : "Membresía mensual LABURO Básica",
        external_reference: user.id,
        metadata: { user_id: user.id, plan },
        payer_email: user.email,
        auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: price, currency_id: "ARS" },
        back_url: `${siteUrl.replace(/\/$/, "")}/express?membership=return`,
        status: "pending"
      }), cache: "no-store"
    });
    const result = await mpResponse.json();
    if (!mpResponse.ok || !result.init_point) return NextResponse.json({ error: "Mercado Pago no pudo iniciar la suscripción. Revisá las credenciales y la configuración." }, { status: 502 });
    return NextResponse.json({ checkoutUrl: result.init_point });
  } catch {
    return NextResponse.json({ error: "No pudimos iniciar el pago. Intentá nuevamente." }, { status: 500 });
  }
}
