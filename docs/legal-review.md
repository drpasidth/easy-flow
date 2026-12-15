# Legal review pack: PDPA notice and Service Agreement

Status: **Published to the sign-up page (v1.0) after owner review.** Edited master copies are in `docs/*.docx`; run `node scripts/docx-to-legal-html.mjs` after any edit to publish. A Thai lawyer should still review both documents.

Bracketed text still visible on the published pages (fill in or remove): see the list at the end of this memo.

## Files

| File | Purpose |
|---|---|
| `public/legal/pdpa-notice.html` | Personal Data Protection Notice (PDPA B.E. 2562), version 1.0 |
| `public/legal/service-agreement.html` | Service Agreement with Annex A (Data Processing, Section 40 PDPA), version 1.0 |
| `docs/legal-review.md` | This memo |

The sign-up page loads both files, so each text exists in one place. The server stores a SHA-256 fingerprint of each file with every acceptance.

## Basis used

- Thai Personal Data Protection Act B.E. 2562 (2019): notice duties (s.23), lawful basis (s.19, s.24), sensitive data (s.26), cross-border transfer (s.28-29), data subject rights (s.30-36), security and breach notice to the regulator within 72 hours (s.37), processor duties (s.40), records of processing (s.39), DPO (s.41), complaints (s.73).
- Electronic Transactions Act B.E. 2544 (2001): electronic acceptance of the agreement.
- Civil and Commercial Code: limits on excluding liability for wilful or grossly negligent conduct.
- Templates follow common practice for Thai SaaS providers and the general structure of GDPR-style notices, adapted to the PDPA.

**The section numbers must be checked by counsel.** I drafted them from knowledge and did not have access to the official text at drafting time.

## Placeholders to fill in (search for `[` in both files)

- Legal name, registered address, privacy and support emails, phone.
- DPO: appoint one, or confirm none is required (s.41).
- Hosting country, list of processors and sub-processors.
- Retention periods (applications, accounts, audit log).
- Service levels: availability, support hours, response time, backup frequency and restore objective.
- VAT status of the fees (inclusive or exclusive).
- Court jurisdiction and language that prevails.
- Breach notice window to customers (24 or 48 hours).
- Effective date.

## Gaps found in the current system (fix before going public)

1. **Passwords are stored in plain text** in the `tenants` collection and shown to the superuser in the Admin Panel. A Thai PDPA security breach (s.37) would be serious. Hash passwords (for example bcrypt or scrypt) and stop displaying them.
2. **Sign-up form data is kept in `localStorage`** on the applicant's device, including the contact details. Remove it or document it in the notice.
3. **Default owner login** `admin / admin1234` is used when no owner list has been saved. Force a password change at first login.
4. **Authentication is client-side** (see the comment in `AuthGate.jsx`). The API does not check who is calling most endpoints, so the superuser-only rules are UI-only. Add server-side sessions before public use.
5. **The API has no HTTPS** when served over the network. Put it behind HTTPS.
6. **Client IP address** is recorded from `X-Forwarded-For` if a proxy sends it, otherwise from the socket. Behind the Vite dev proxy the IP will show as the local proxy address; use the production reverse proxy so the real client IP is captured.
7. **Thai version** of both documents should be provided for Thai users, with the English version marked as the controlling text if chosen in s.17.
