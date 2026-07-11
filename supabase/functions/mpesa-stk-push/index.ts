// supabase/functions/mpesa-stk-push/index.ts
//
// Called from the app when an employer clicks "Pay to unlock chat."
// Looks up the hire, prompts an M-Pesa STK push on the employer's phone,
// and records a `pending` row in `payments`. The `mpesa-callback` function
// flips it to `completed` (and the hire to `paid`) once Safaricom confirms.
//
// Deploy: supabase functions deploy mpesa-stk-push
// Required secrets (supabase secrets set NAME=value):
//   MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET   — Daraja app credentials
//   MPESA_SHORTCODE                             — your Paybill/Till number
//   MPESA_PASSKEY                               — Lipa Na M-Pesa Online passkey
//   MPESA_CALLBACK_URL                          — the deployed mpesa-callback URL
//   MPESA_ENV                                   — "sandbox" or "production"
//
// TODO before going live: get these from https://developer.safaricom.co.ke
// (sandbox first, then apply for a production shortcode).

import { createClient } from "npm:@supabase/supabase-js@2";

const MPESA_ENV = Deno.env.get("MPESA_ENV") ?? "sandbox";
const MPESA_BASE_URL =
  MPESA_ENV === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke";

Deno.serve(async (req) => {
  // Browsers preflight cross-origin POSTs (the deployed frontend and this
  // function live on different origins) — without an explicit OPTIONS
  // response, supabase.functions.invoke() from the browser fails before
  // the request body is even sent.
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS_HEADERS });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing Authorization header" }, 401);

    // Client bound to the caller's JWT, so RLS applies normally when we
    // read `hires` — an employer can only unlock their own hire.
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { hire_id } = await req.json();
    if (!hire_id) return json({ error: "hire_id is required" }, 400);

    const { data: hire, error: hireError } = await supabase
      .from("hires")
      .select("id, employer_id, status, unlock_fee_ksh, payment_status")
      .eq("id", hire_id)
      .single();
    if (hireError || !hire) return json({ error: "Hire not found" }, 404);
    if (hire.payment_status === "paid") return json({ error: "Already unlocked" }, 400);
    if (hire.status !== "worker_confirmed") {
      return json({ error: "This worker hasn't been confirmed as available yet." }, 400);
    }

    // Global kill switch (Admin > Settings). If payment collection is off,
    // don't charge anyone — just unlock the chat the same way the admin
    // "worker available" skip-payment path does.
    const { data: settings } = await supabase.from("app_settings").select("payments_enabled").eq("id", 1).single();
    if (settings && settings.payments_enabled === false) {
      const adminSupabase = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
      );
      await adminSupabase.from("hires").update({ status: "active", payment_status: "paid" }).eq("id", hire.id);
      return json({ ok: true, skippedPayment: true });
    }

    // Phone lives in `contact_info`, not `profiles` (moved in migration 0002
    // so RLS can guard it separately). The caller-scoped client can read its
    // own row via the "contact_info: read own" policy.
    const { data: employerContact } = await supabase
      .from("contact_info")
      .select("phone")
      .eq("id", hire.employer_id)
      .single();
    if (!employerContact?.phone) {
      return json({ error: "Add a phone number in Account settings before paying." }, 400);
    }

    // ---- Get an OAuth token from Daraja ----
    const consumerKey = Deno.env.get("MPESA_CONSUMER_KEY");
    const consumerSecret = Deno.env.get("MPESA_CONSUMER_SECRET");
    const shortcode = Deno.env.get("MPESA_SHORTCODE");
    const passkey = Deno.env.get("MPESA_PASSKEY");
    const callbackUrl = Deno.env.get("MPESA_CALLBACK_URL");

    if (!consumerKey || !consumerSecret || !shortcode || !passkey || !callbackUrl) {
      return json(
        { error: "M-Pesa isn't configured yet. Set MPESA_* secrets — see this file's header comment." },
        501
      );
    }

    const tokenRes = await fetch(`${MPESA_BASE_URL}/oauth/v1/generate?grant_type=client_credentials`, {
      headers: { Authorization: "Basic " + btoa(`${consumerKey}:${consumerSecret}`) },
    });
    const { access_token } = await tokenRes.json();

    const timestamp = new Date()
      .toISOString()
      .replace(/[^0-9]/g, "")
      .slice(0, 14);
    const password = btoa(`${shortcode}${passkey}${timestamp}`);
    const phone = normalizeKenyanPhone(employerContact.phone);

    const stkRes = await fetch(`${MPESA_BASE_URL}/mpesa/stkpush/v1/processrequest`, {
      method: "POST",
      headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: "CustomerPayBillOnline",
        Amount: hire.unlock_fee_ksh,
        PartyA: phone,
        PartyB: shortcode,
        PhoneNumber: phone,
        CallBackURL: callbackUrl,
        AccountReference: `hire-${hire.id}`,
        TransactionDesc: "Unlock ReedSay chat",
      }),
    });
    const stkData = await stkRes.json();

    // Service-role client so we can write to `payments` (blocked for regular
    // users by RLS — see the migration comment on that table).
    const adminSupabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );
    await adminSupabase.from("payments").insert({
      hire_id: hire.id,
      employer_id: hire.employer_id,
      amount_ksh: hire.unlock_fee_ksh,
      provider: "mpesa",
      provider_reference: stkData.CheckoutRequestID ?? null,
      status: "pending",
    });

    return json({ ok: true, checkoutRequestId: stkData.CheckoutRequestID });
  } catch (err) {
    return json({ error: String(err) }, 500);
  }
});

function normalizeKenyanPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0")) return "254" + digits.slice(1);
  if (digits.startsWith("254")) return digits;
  return "254" + digits;
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS },
  });
}
