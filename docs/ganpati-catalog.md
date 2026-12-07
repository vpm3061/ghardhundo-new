# Ganpati catalog and buyer personas

The canonical seed is `lib/data/ganpati-catalog.json`. Apply the `ganpati_buyer_personas` migration to add the persona fields and replace the obsolete Oxford catalog. It is repeatable and preserves existing 800/1600 SCO IDs and their lead/visit references. The three old Oxford price-only records remain inactive for historical relationships; public queries exclude them.

There are six units across five buyer groups: studio, business suite, bare-shell office, retail, and two independent SCO sizes. Both SCO sizes share the same buyer persona. This resolves the two supplied five-item lists without discarding the additional office configuration or combining different SCO prices.

`bestFor` is the stored string array. `bestForTags` is a generated database alias, so tags cannot drift. `bestForBadge` and `bestForExplanation` contain display copy. Older residential listings receive a display-only family/end-user fallback; other old listings omit the badge. Buyer filtering combines with existing type, budget, city, status and search criteria. Homepage GET search carries `buyer` to `/properties`.

Carpet area supports two decimal places (1,446.44 for the flagship SCO). Supplied headline areas are stored in `super_area`; no unsupported carpet-area conversion is made for the other units.

Project registration and November 2030 completion are recorded at [UP-RERA](https://up-rera.in/Projectsummary?IRSAHEB=D6PY3lyims8%3D&NPJ6RAme=gNRErG87LCPczF7PTy97fNFoAimxJy7g&PaURJEMAN4=ZL9MNERkNdZEoYcXlRoqCzg06WBEExdU&UI0aPA1ISD=mJj3pgjG9Dk%3D&hfFlag=GL34ZTSSjlw%3D). [GIDCO's project site](https://ganpaticapitalcourt.co/) links the Oxford Street brochure and lists the hospitality collaborations. Unit prices, dimensions and rights follow the owner's supplied catalog; the project-registration badge does not certify these commercial terms. Orenzaa's broader verification and direct-builder-pricing flags are not enabled by this import.

Run `node --test tests/property-personas.test.mjs tests/trust.test.mjs` and `npm run build`. Browser QA should cover combined buyer/budget/type filtering, Clear, missing-area cards, mobile wrapping, and the existing Site Visit CTA.

Validation completed: ten tests pass, production build passes, and headless Edge checks pass at desktop and 375px mobile widths. Supabase public-role queries confirm six active units, three retired entries, matching persona aliases, and no missing headline areas.

Deployment: following explicit release approval, the corrected catalog UI and official walkthrough were deployed to https://ghardhundo-eight.vercel.app on 15 November 2026. The separate `orenzaa.com` owner login is still unavailable.

The `ganpati_project_walkthrough` migration attaches the developer-hosted MP4 to all six units using `video_url`. The player uses native controls, inline mobile playback, no autoplay and `preload="none"`; the original 225 MB video is streamed from the developer rather than downloaded into this repository. Browser playback verified a duration of 347.349 seconds. A direct video link remains available if embedded playback fails.

The security advisor also reports issues outside this change: missing policies on `builders` and `dealer_lead_status_log`, mutable search paths on `update_updated_at` and `handle_new_user`, an exposed security-definer function, and disabled leaked-password protection. No new role grants or access policies were added. Review [Supabase database security advisors](https://supabase.com/docs/guides/database/database-advisors) separately.
