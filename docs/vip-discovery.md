# Property discovery, referrals and VIP passes

Property URLs use `/properties/<title-slug>--<uuid>`; existing `/property/<uuid>` links remain supported. The property CTA opens the shared five-step form in a dialog. Sign-in preserves and restores its answers and reopens the dialog.

RERA registration and Orenzaa media/listing review are separate. Missing charge estimates remain visible, and an estimated total is calculated only when every disclosed charge category is populated. It is never a confirmed quote.

Approved partners (`profiles.is_partner`) receive a stable `ORZ-<city>-<number>` ID. Admin approval generates the code; users cannot approve themselves or edit it. Existing approvals remain supported. Partner IDs appear in their expert dashboard and WhatsApp property links. There are no WhatsApp Cloud API calls.

The first valid referral receives an opaque database-backed token expiring after 90 days. Browser storage restores the same token; cookies carry it to submission. Signing in binds the lock to the buyer account. Expiry never extends on repeat visits. Inactive partners, fabricated codes and self-referrals are rejected. New enquiries and passes store the resolved partner internally. Client-supplied partner/referrer fields cannot override this lock.

New property bookings create a `VIP-` pass ID with 12 random hexadecimal characters, a separate UUID verification code, and property/builder/location snapshots. Existing pass IDs remain valid. Passes are generated inside the enquiry transaction and returned immediately; retries use the request ID. General requirements without a selected property remain enquiries until a property is selected.

The confirmation, `/visits` and PDF use the same pass mapping. Public verification returns only pass ID, property name and buyer-facing status, never names, phones, partner IDs, scores or admin notes. PDF access remains authenticated and subject to existing row-level access policies. QR appears on the card; the PDF includes the printable verification code and verification URL.

Buyer status labels map New/Called/Tagged to Request Received, Visit Fixed to Visit Slot Confirmed, Visited to Visited, and Closed/Deal Done to Deal Done. Lost/Not Interested show Enquiry Closed with an invitation to browse again.

Validation: `node --import ./tests/resolve-ts.mjs --experimental-strip-types --test tests/vip-discovery.test.mjs`; card rendering additionally uses `--import ./tests/render-tsx.mjs`. `tests/vip-attribution.sql` runs entirely inside a rollback transaction, including temporary partner approvals; no test leads, passes, notifications or approvals survive. `tests/property-detail-browser.mjs` checks mobile layout, missing estimates, WhatsApp links and sign-in resumption.

The private attribution tables intentionally have RLS enabled with no direct client policies or grants. Access is through narrowly scoped functions with fixed search paths.
