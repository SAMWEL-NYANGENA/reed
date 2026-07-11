// supabase/functions/mpesa-callback/index.ts
//
// This is the public URL you give Safaricom as MPESA_CALLBACK_URL. Once an
// STK push succeeds or fails, Daraja POSTs the result here. On success, we
// mark the payment `completed` and the hire `paid`, which is what unlocks
// messaging (see the `messages` RLS policy in the migration).
//
// Deploy: supabase functions deploy mpesa-callback --no-verify-jwt
// (--no-verify-jwt because Safaricom's servers can't send a Supabase JWT —
// this endpoint is public by nature, like any payment webhook. It only
// trusts a CheckoutRequestID that WE generated and stored in `payments`,
// so a stranger can't use it to mark arbitrary hires as paid.)

import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  try {
    const body = await req.json();
    const result = body?.Body?.stkCallback;
    if (!result) return json({ ok: true }); // ignore anything unexpected

    const checkoutRequestId = result.CheckoutRequestID;
    const success = result.ResultCode === 0;

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: payment } = await supabase
      .from("payments")
      .select("id, hire_id")
      .eq("provider_reference", checkoutRequestId)
      .single();

    if (!payment) return json({ ok: true }); // unknown reference, nothing to do

    await supabase
      .from("payments")
      .update({ status: success ? "completed" : "failed" })
      .eq("id", payment.id);

    if (success) {
      await supabase.from("hires").update({ payment_status: "paid", status: "active" }).eq("id", payment.hire_id);
    }

    return json({ ok: true });
  } catch (err) {
    return json({ error: String(err) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}
