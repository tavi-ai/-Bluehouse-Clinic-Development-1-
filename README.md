# Bluehouse Clinic — development and deployment foundation

This project keeps the existing multi-file patient website and local Node/SQLite preview, and adds a Cloudflare Workers + D1 deployment foundation for continuous delivery.

## Cost-conscious production target
- Cloudflare Registrar `.com`: currently listed at US$11.17/year (domain availability must be checked at checkout).
- Cloudflare Workers Paid: US$5/month minimum, billed monthly; budget US$60/year. Includes higher request allowances. D1 usage is separately metered only beyond included allowances.
- Cloudflare D1: included usage is ample for an early single-clinic launch; paid-plan Time Travel provides 30-day point-in-time recovery.
- Staging: a separate Worker and D1 database on the Free plan, subject to free-tier limits.
- Zoho Mail Lite 5GB: Nigeria pricing currently shown as ₦770/user/month on annual billing, or ₦9,240/year for one mailbox.
- Brevo Free: US$0, up to 300 email sends/day, including transactional email. Monitor the daily limit and delivery queue.

Indicative baseline recurring cost: about US$71.17/year + ₦9,240/year, before taxes, currency conversion, bank/card fees, usage overages or optional services. Cloudflare Workers is monthly billing rather than an annual prepayment. Verify prices again at checkout.

## Important production status
The Cloudflare Worker and D1 schema are an initial migration foundation, not a finished or approved patient-booking system. Public booking writes intentionally return `503` until the secure staff/doctor authentication, availability engine, overlap-safe booking transaction, cancellation/rescheduling links, reminders, email delivery, audit trail, exports, backups and operational tests are complete. Do not deploy this as a live booking service or enter real patient data yet.

## Local preview
Requires Node.js 22.5+ (Node 24 recommended). Run `npm start` and open `http://localhost:3000`. The local SQLite server remains a prototype and must not be exposed publicly.

## Cloudflare setup (adult account owner / clinic owner)
1. Create separate production and staging D1 databases in the clinic owner's Cloudflare account.
2. Replace the two placeholder `database_id` values in `wrangler.toml` with the IDs returned by Cloudflare.
3. Install dependencies with `npm install`.
4. Apply the staging migration and deploy staging: `npm run db:staging`, then `npm run cf:deploy:staging`.
5. Test staging. Apply production migration and deploy only after the security and acceptance checklist is passed.
6. Connect the Git repository to Cloudflare Workers Builds for automatic deployments. Protect the production branch; merge reviewed changes into staging first, then promote to production.
7. Configure secrets in Cloudflare's protected dashboard/secret store. Never put passwords, API keys, private tokens or patient data in source control or chat.

## Database
D1 migrations live in `migrations/`. Production and staging must use separate database IDs. The schema includes appointment types, weekly availability, blocked dates, booking configuration, appointments and private-by-default feedback. Booking logic and the unique overlap guard still need implementation before bookings are enabled.

## Security and launch gates
- Replace the prototype shared admin-key gate with individual doctor/staff accounts, passkeys and secure email-based 2FA (no authenticator apps), role permissions, 30-minute idle timeout and revocable sessions.
- Add doctor-issued individual daily staff authorisation codes, expiry at midnight Africa/Lagos, and immutable audit events.
- Implement doctor-controlled availability, appointment durations and daily limits; atomic slot reservation; secure patient management links; 24h/2h reminders; 6h cancellation cutoff; automatic no-show marking with an appropriate grace period.
- Add a privacy notice, lawful basis/consent review, retention and deletion workflows, least-privilege access, encryption, security monitoring and tested restore procedures before real patient data is used.
- Use verified clinic details and doctor-approved evidence for all professional claims. The doctor’s actual portrait will be supplied later. Never present generated clinic illustrations as real premises or people.
