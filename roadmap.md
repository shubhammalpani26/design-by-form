# Roadmap

## Product page proof + phone Buy bar (2026-12-15)
- [x] Redo the eight finished-piece photos in eight different everyday settings with level bases; used in the gallery and selected-colour photo
- [x] Product-page reviews read approved 4–5 star reviews from the /reviews form; admin "complimentary piece" mark added; no reviews added by us
- [x] "Finished pieces" gallery and Iggy the Golden Girl video placed beside reviews
- [x] Phone Buy bar fixed as soon as the render shows; all three sizes with prices before the render
- Waiting on owner: five partners submit reviews via /reviews, then approve + mark complimentary in admin; publish
- [ ] Monument video: owner approved the Sand-finish stills; Kling job submitted (120 credits) — retrieve, add the 2s From $59 end card, save the 10s video to the evergreen collection; do not resubmit
- [x] Monument: BAILEY sculpture redone in Sand finish across all four stills (8 Kling credits); saved for approval, video still paused

## Pet-page photo makeover + render conversion (2026-12-14)
- [x] Turn all eight existing finished-piece photos into polished references and use them in the gallery and selected-colour photo; desktop/mobile assets verified
- [x] Let guests revise an existing render's colour without sign-in while preserving initial-preview limits; size changes remain render-free; server deployed and mocked browser path verified
- [x] Trace reveal-screen exits: 18/47 sessions had no later deliberate action, but 10 have later render-success records, so the cohort is mixed; no holdback answers exist, mobile Buy is below the first reveal viewport, and motive remains unproven

## Monument BAILEY revision (2026-12-15)
- [x] Confirm BAILEY and submit one four-still Kling batch with a single-colour cream dachshund and the attached sculpture rules (8 Kling credits)
- [x] Retrieve and inspect the existing BAILEY job; all four stills and the approval board saved to the evergreen collection; lettering and cream dog checked, minor continuity drift and indoor opening flagged; no resubmission
- [x] Retrieved and inspected the two requested replacements: a copper-brown dachshund with visible fur in the sniff and owner shots, distinct from the bone-white BAILEY sculpture (4 Kling credits); save both and an approval board to the evergreen collection
- Monument video waits for approval of the replacement stills; live ads and publishing remain untouched

## Evergreen Kling creatives (2026-12-14)
- [x] Prepare and visually inspect two no-generation-credit approval boards: Reaction ladder and The monument, each 10s with five 2s beats, vertical 9:16 and From $59 ending
- [x] Confirm Kling balance: 1,530; locate real black-cat, pug, golden and white-dog finished-piece references; leave ads, posting and live app untouched
- [x] Download and inspect all eight completed Kling scene stills (16 credits total), add them to the evergreen approval collection, and show two five-beat boards. No TT-table photos supplied; stepped monument base and village continuity flagged, no retries.
- [x] Owner approved invented ultra-realistic Kling dachshund renders instead of TT-table references; physical fidelity/size not verified against a shipped piece
- [x] Complete approved Reaction ladder as a 10-second video with the 2-second From $59 ending, saved to the approval collection
- [ ] Monument video waits for approval of the BAILEY stills; no posting or ad activation authorised

## Reviews: guests can post with photos (2026-12-11)
- [x] Let signed-out shoppers submit a review with a photo or video, matching guest ordering; every review still waits for approval
- [x] Store review media in the existing public product folder under reviews/ (a new public folder is blocked by workspace policy); product and creator files untouched
- [x] Verify a signed-out submission with an attached photo end-to-end and remove the test review; the 70-byte test photo could not be deleted (storage rules deny deletes)
- Publishing required: the review upload fix and this change are not live yet.

## Required US delivery phone (2026-12-09)
- [x] Require a complete phone in US checkout with “For delivery updates only.”; preserve explicit international codes and normalize local US numbers to +1
- [x] Verify blank-phone rejection and unpaid Razorpay handoff that skips contact entry; leave AU, promo box, Christmas offer, mobile Pay and ads unchanged
- Verified at 390×844 and 1280×1800: local US number sent as +12025550147; live provider contact prefill matched and payment options/card entry opened without the mobile-number step. Server rejected blank phone before order creation; 13 regression tests and independent review passed. No charges, AI generations, or manufacturing. Phone server update deployed; frontend needs publishing. Native Instagram/iPhone behavior remains untested.

## US shopper drop-offs (2026-12-09)
- [x] Keep the last successful preview and Buy now available after rejected tweaks/colour changes, without forced sign-in; retain server preview limits
- [x] Make ZIP lookup failure/slow lookup recoverable and show checkout field/payment errors in place; shared card/Apple Pay order creation and privacy-safe funnel diagnostics
- [x] Verify 390×844 Instagram-like checkout and 1280×1800 preview retry recovery, with real unpaid $49 Razorpay handoff through card entry; 9 regression tests passed, no generations/charges/manufacturing, QA orders/reminders removed, ads untouched
- Publishing required for these frontend fixes. Native Instagram/iPhone and actual card authorization were not tested; Razorpay still asks for mobile when blank and defaults to +91, despite its documented hide setting. Nyzora phone remains optional, with clear notice of the provider step.

## Australia keepsake friction pass (2026-12-06)
- [x] Remove duplicated product merchandising and reassurance lines; simplify low-resolution guidance
- [x] Replace the mug mockup with the supplied blank mug and a curved, shaded print preview
- [x] Use the supplied wire-free Nyra/Nalaa photos and the main Nyzora wordmark
- [x] Show Save my design only on an exit attempt, with an enforced 48-hour save window and a 24-hour reminder
- [x] Take shoppers from their finished preview directly to checkout; retain optional sculpture add-on
- [x] Verify the revised mobile flow, saved-design exit prompt, mug rendering and Sydney checkout through the Pay button without charging or manufacturing; remove test previews

## Australia keepsake testing feedback (2026-12-06)
- [x] Replace technical photo-resolution warnings with simple, reassuring guidance while retaining the low-resolution check
- [x] Move keepsake and frame selection before upload; use clear mug wording and Nyzora typography
- [x] Show only selected keepsake previews and correct the mug artwork overlay
- [x] Replace sculpture gallery with supplied Cooper, Biscuit and Clover photos
- [x] Rename checkout actions, simplify dispatch copy, support in-summary item removal, preserve address details and make phone optional
- [x] Test the revised mobile flow and server validation without payment or manufacturing; clean QA records

## Australia keepsake demand test (2026-12-06)
- [x] Verify the live Razorpay account accepts AUD with an unpaid A$1 provider order; no charge and no currency fallback
- [x] Build the Australia-only landing page with supplied real imagery, both design paths, low-resolution guidance and instant product previews
- [x] Add shared four-AI-previews-per-day accounting, portrait tweaks/email opt-in, and on-demand sculpture preview/add-on
- [x] Add server-priced AUD Razorpay pre-orders, Australian addresses, dispatch estimates, payment verification and confirmation emails
- [x] Add admin AU fulfilment with original design downloads and separate keepsake/sculpture sent controls; no automatic fulfilment
- [x] Add consent-gated, AU-distinguishable Meta browser/server events and AUD Purchase confirmation
- [x] Test phone-sized upload and AI paths, low-res warning, sculpture add-on and unpaid Sydney checkout; clean QA records; 159 shared server tests pass
- [x] Leave UK/EU, Etsy, blanket, US keepsake add-on and existing US sculpture funnel untouched
- Owner testing still required after publish: complete a real A$ payment, receive the confirmation email, and confirm Meta received one deduplicated AUD Purchase. Test tracking was deliberately intercepted, so provider receipt is not claimed.

## Mobile checkout (2026-12-04)
- [x] Make phone optional in form and order creation; 9 phone/pricing tests passed
- [x] Keep mobile Pay visible and checkout summary below the header; keep promo box open
- [x] Verify mobile/desktop and real $59 unpaid Razorpay handoff with blank phone, without charging or manufacturing
- Limitation: Razorpay still asks for mobile number inside its own window; documented hidden-contact setting did not remove it in the live check

## Partner sale emails (2026-11-29)
- [x] Add a paid-order partner email with sale commission, month-to-date earnings/orders, delivery breakdown and net payable from completed months
- [x] Derive recipients from the ledger, exclude free/test/void orders, dedupe each basket, keep payment and manufacturing unchanged
- [x] 35 calculation/notification tests passed; payment handlers deployed; live protected email preview checked on desktop/mobile without sending partners test emails or charging an order

## Reusable store display (2026-11-29)
- [x] Replace unclear display photos with the website’s NYRA/NALAA studio photograph in revised printable and editable files; inspect both versions and verify QR/promo field
- [x] Create Letter countertop design (also prints on A4 using Fit) with real sculpture photos and uploaded QR
- [x] Add editable PDF promo-code field and reusable PowerPoint design; changing printed text does not create a checkout code
- [x] Inspect PDF and rendered PowerPoint, remove background remnants/automatic shadows, and decode finished QR successfully

## Daily social posting (2026-11-28)
- [x] Queue Jerrod’s real Chente reaction video (Nov 29); admin playback and Meta dry-run passed
- [x] Diagnose posting gap: finished-media queue exhausted Nov 19; add queue/stalled-post owner alerts (deployed, first email confirmed sent)
- [x] Generate seven Kling photos and one 10-second Reel (128 Kling credits); three faithful edits accepted, four inaccurate edits replaced by original real photos
- [x] Second rabbit Reel generated; owner rejected it for ads (do not use)
- [x] Schedule one post per day Nov 29–Dec 7 at 16:00 UTC; Instagram with Facebook mirroring; nine-post admin queue and representative Meta dry-runs passed

## Done: conversion improvements (2026-11-22)
- [x] Ship-by date only ("Crafted & ships by {date}", 8 business days, no delivery window) on preview/checkout + product page
- [x] Second identical copy at 35% off ($39/$58/$90) — client toggle + server-side pricing in razorpay-checkout (deployed)
- [x] Guarantee strip above pay action: "Free remake if it's not right · Made to order in the USA · Packed safely, free US shipping"
- [x] Tests for second-copy pricing (6 passed); typecheck clean; product page verified in preview

## Done: B2B outreach share (2026-11-23)
- [x] Business emails state: own code, 5% off customers, 20% per order to partner, 30% on Statement (deployed; 6 waiting drafts updated)
- [x] Creators moved to the same share: followers 10% off, 20% per order, 30% on Statement; 10-order bonus dropped (deployed)

## Done: Chente ad
- [x] Real reaction ad created and activated with approval; other Holiday Gift ads paused

## Partner dashboard (2026-11-27)
- [x] Admin-only partner records, gifted-order links and referral codes
- [x] Customer orders, previews and production files inside each partner
- [x] Automatic 20% / 30% earnings and month-end payable ledger with recorded manual payments
- [x] Backfill confirmed outreach gifts, test permissions/calculations and verify real admin flow
- [x] Refresh outreach replies without sending, show recipients still needing a gift order versus placed orders, and include shipping IDs
- [x] 43 tests passed; real admin desktop/mobile and 3D checks passed; temporary test records removed

## Holiday Kling stories (2026-11-28)
- [x] Generate and inspect three 15-second holiday drafts with Kling (450 credits), saved in Files; product-detail drift flagged, no ad creation or activation
- [x] Holiday drafts rejected by owner; no ads created, no regeneration authorised
- [x] Review black-cat, pug and white-dog Reels and schedule December 8–10 at 16:00 UTC; all three Meta dry-runs accepted and admin queue read-back verified
