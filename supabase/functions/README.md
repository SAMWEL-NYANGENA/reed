# Payment Edge Functions (M-Pesa)

These two functions implement the "pay Ksh X to unlock chat with a worker" flow —
but only after an admin has confirmed the worker is genuinely available. See the
main README's "Concierge hire workflow" section for the full picture.

- **`mpesa-stk-push`** — called by the app when an employer clicks "Pay via M-Pesa."
  Refuses unless `hires.status = 'worker_confirmed'` (i.e. an admin has already
  called the worker), then prompts an M-Pesa STK push (the payment popup) on the
  employer's phone.
- **`mpesa-callback`** — the public webhook Safaricom calls once the payment
  succeeds or fails. Marks the hire `paid` + `active`, which is what unlocks the
  `messages` table for that conversation (enforced by RLS, not just the UI).

## How difficult is this, realistically?

The code is done — what's left is entirely Safaricom's process, not engineering:

- **Sandbox (today, free, ~15 minutes):** sign up at developer.safaricom.co.ke,
  create an app, get a test Consumer Key/Secret + the shared test shortcode
  `174379`. You can test the *entire* flow — STK push, callback, chat unlocking —
  with zero real money using their test phone numbers.
- **Production (real money, real timeline):** you need a registered business
  and a Paybill or Till number. Safaricom's business verification (KYC,
  business registration docs) typically takes a few days to a couple of weeks,
  not a coding problem — it's paperwork and their review queue. Once approved,
  you swap the sandbox credentials for production ones and change `MPESA_ENV`
  to `production`. No code changes needed.

## What you need before this works

1. A Safaricom Daraja account: https://developer.safaricom.co.ke — start with a
   **sandbox** app (free, instant) to test, then apply for a production
   **Paybill or Till number** when you're ready to take real payments.
2. From your Daraja app: Consumer Key, Consumer Secret, and (for STK push)
   your Shortcode + Lipa Na M-Pesa Online Passkey.

## Deploy

```bash
supabase functions deploy mpesa-stk-push
supabase functions deploy mpesa-callback --no-verify-jwt
```

Then set secrets (sandbox values first):

```bash
supabase secrets set MPESA_CONSUMER_KEY=xxx
supabase secrets set MPESA_CONSUMER_SECRET=xxx
supabase secrets set MPESA_SHORTCODE=174379
supabase secrets set MPESA_PASSKEY=xxx
supabase secrets set MPESA_ENV=sandbox
supabase secrets set MPESA_CALLBACK_URL=https://<your-project-ref>.supabase.co/functions/v1/mpesa-callback
```

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are already available to every
Edge Function automatically — no need to set those yourself.

## Testing before you have a real Paybill

Safaricom's sandbox uses a shared test shortcode (`174379`) and test phone
numbers — their docs list which numbers "succeed" in sandbox. This lets you
test the whole flow (STK push → callback → hire unlocked) without a real
till number or real money.

## Until this is deployed

The "Pay via M-Pesa" button in the app will show an error telling the
employer payments aren't set up yet, rather than silently failing — see the
501 response in `mpesa-stk-push/index.ts`.
