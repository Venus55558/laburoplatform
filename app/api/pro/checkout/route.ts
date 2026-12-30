import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const accessToken = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const mpToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    const price = Number(process.env.LABURO_PRO_MONTHLY_PRICE_ARS);

    if (!accessToken || !supabaseUrl || !anonKey) return NextResponse.json({ error: "Iniciá sesión para continuar." }, { status: 401 });
    if (!mpToken || !siteUrl || !Number.isFinite(price) || price <= 0) {
      return NextResponse.json({ error: "La membresía PRO todavía no está configurada. Falta conectar Mercado Pago y definir el precio mensual." }, { status: 503 });
    }

    const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${accessToken}` },
      cache: "no-store"
    });
    if (!authResponse.ok) return NextResponse.json({ error: "La sesión venció. Volvé a ingresar." }, { status: 401 });
    const user = await authResponse.json();
    if (!user?.id || !user?.email) return NextResponse.json({ error: "No pudimos validar tu cuenta." }, { status: 401 });

    const serviceResponse = await fetch(`${supabaseUrl}/rest/v1/professional_services?select=id&user_id=eq.${encodeURIComponent(user.id)}&limit=1`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${accessToken}` },
      cache: "no-store"
    });
    const services = await serviceResponse.json();
    if (!serviceResponse.ok || !Array.isArray(services) || services.length === 0) {
      return NextResponse.json({ error: "Primero publicá tu perfil profesional gratuito en LABURO EXPRESS. Después vas a poder contratar PRO." }, { status: 400 });
    }

    const mpResponse = await fetch("https://api.mercadopago.com/preapproval", {
      method: "POST",
      headers: { Authorization: `Bearer ${mpToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        reason: "Membresía mensual LABURO PRO",
        external_reference: user.id,
        payer_email: user.email,
        auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: price, currency_id: "ARS" },
        back_url: `${siteUrl.replace(/\/$/, "")}/express?membership=return`,
        status: "pending"
      }),
      cache: "no-store"
    });
    const result = await mpResponse.json();
    if (!mpResponse.ok || !result.init_point) {
      return NextResponse.json({ error: "Mercado Pago no pudo iniciar la suscripción. Revisá las credenciales y la configuración." }, { status: 502 });
    }
    return NextResponse.json({ checkoutUrl: result.init_point });
  } catch {
    return NextResponse.json({ error: "No pudimos iniciar el pago. Intentá nuevamente." }, { status: 500 });
  }
}
