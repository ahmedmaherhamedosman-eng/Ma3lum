# Fawaterk API v3 migration

Fawaterk ends API v2 support on 31 December 2026. Ma3lum used a custom v2
integration (`POST /api/v2/createInvoiceLink`, Bearer API key) in the Supabase
Edge Functions `fawaterk-create-checkout` / `fawaterk-webhook`.

## What changed
- Checkout: when `FAWATERK_CLIENT_ID` + `FAWATERK_CLIENT_SECRET` secrets exist,
  the function uses API v3: OAuth2 `client_credentials` via `POST /oauth/token`,
  then hosted checkout via `POST /api/v3/createTransaction` (no
  `payment_method_id`). The returned `intent_key` is stored as
  `payments.provider_payment_id`.
- Webhook: accepts both v3 fields (`transaction_id`, `transaction_key`,
  `status`, `transactionHashKey`) and legacy v2 invoice fields, verifying the
  HMAC-SHA256 signature with the vendor key (`FAWATERK_VENDOR_KEY` or
  `FAWATERK_API_KEY`) and matching pending payments by intent/transaction key.
- Transitional fallback: until the OAuth secrets are added, checkout still uses
  v2 so payments do not break. Remove the fallback after v3 is verified.

## Required action (Ahmed, in Fawaterk dashboard)
1. Fawaterk → Integrations → create OAuth client credentials.
2. Supabase → Edge Functions → Secrets: add `FAWATERK_CLIENT_ID` and
   `FAWATERK_CLIENT_SECRET`. Keep `FAWATERK_API_KEY`/`FAWATERK_VENDOR_KEY`
   for webhook verification.
3. Redeploy the two Edge Functions (`supabase functions deploy
   fawaterk-create-checkout fawaterk-webhook`) — pushing to GitHub/Vercel does
   not deploy Supabase functions.
4. Test a checkout end-to-end (payment methods must be activated by Fawaterk
   support first — still pending).
