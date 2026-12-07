# LinkedIn publishing

Admin UI: https://orenzaa.com/admin/social

Register this exact redirect in the LinkedIn app Auth tab:
`https://orenzaa.com/api/linkedin/callback`

Production requires `LINKEDIN_CLIENT_ID` and `LINKEDIN_CLIENT_SECRET` (server-only). The app must have Share on LinkedIn and Sign In with LinkedIn using OpenID Connect. Connect from the admin UI; authorization requests `openid profile w_member_social`. No email, connections or feed read permission is requested. Company-page publishing remains unavailable until organization permissions are approved.

## Behavior

- The existing confirmed Orenzaa admin account owns the connection. The returned LinkedIn name is displayed so the admin can confirm the selected account.
- Auto-post is on when first connecting, as disclosed next to the connection button. It applies only to new transitions to active + media-approved after connection. No catalog backfill.
- Each property has one automatic job; later deliberate reposts use Share Again. Repeated requests within two minutes reuse the previous job.
- Uses the first property photo, converted to JPEG, with title, price, numerical area, location, RERA number when present, and listing URL. Buyer enquiries and owner contact fields are excluded.
- Property publication persists independently from posting. pg_net dispatches jobs immediately; pg_cron recovers queued jobs once a minute. Failed jobs are visible for manual reshare. Interrupted jobs are marked unknown, never automatically retried after a possible post.
- Missing photos, unsupported external image hosts, expired access, removed listings and missing approvals produce actionable statuses rather than text-only posts.
- Pause cancels pending automatic jobs. Disconnect deletes connection/token data and cancels pending jobs. Posts already accepted by LinkedIn remain on LinkedIn. An in-flight external request cannot be recalled.

## Security and operation

Tokens use AES-256-GCM with a purpose-specific key derived from the server app secret. Rotating that secret requires reconnecting. Connection and jobs tables live in a non-exposed schema, have RLS enabled, and grant no direct table access to anonymous or authenticated clients. Intentional no-policy RLS notices are deny-by-default. Authenticated admin RPC checks the confirmed account in auth.users. Worker RPC requires a 256-bit app-specific credential; public wrappers are security invoker. Tokens are never included in admin status responses.

Photo downloads allow only Orenzaa, its Supabase host and the existing Ganpati project host; redirects are rejected, payloads capped at 10 MB and decoding capped at 40 million pixels. Other listing sources must upload media to Orenzaa first.

Run `node --experimental-strip-types --test tests/linkedin-crypto.test.mjs tests/linkedin-publishing.test.mjs`. Database checks in `tests/linkedin-queue.sql` execute inside a rollback transaction and replace dispatch with a no-op; run only before a real account is connected. They do not publish anything. A real OAuth roundtrip and real LinkedIn post need the account owner's authorization and remain a separate live validation step.

References: [Share on LinkedIn](https://learn.microsoft.com/en-us/linkedin/consumer/integrations/self-serve/share-on-linkedin), [OpenID Connect](https://learn.microsoft.com/en-us/linkedin/consumer/integrations/self-serve/sign-in-with-linkedin-v2), [Supabase webhooks](https://supabase.com/docs/guides/database/webhooks).
