# Mind Merge 2K27: symposium website

National Level Talent Fest for UG and PG students, Nandha Business School, Nandha Engineering College (Autonomous), Erode.
Thursday, 21 January 2027, Placement Auditorium, registration from 09:30 AM.

Online registration, admin dashboard, and automatic certificate PDFs emailed only after an admin marks a student **Completed**.

```
mind-merge-2k27/
├─ client/   React + Vite + Tailwind + Framer Motion (deploy to Vercel)
└─ server/   Node + Express + MongoDB (Mongoose) + Nodemailer + PDFKit (deploy to Render)
```

## What is in the flyer (and what is not)

Everything on the site comes from the flyer and lives in one file: `server/src/config/symposium.js`.

| Item | Value from flyer |
|---|---|
| UG events | Business Quiz, Best Marketer, Content Creation / Poster / Meme Creation |
| PG events | Best CEO, Business Auction, AdSpark |
| Common events | Corporate Walk, Cultural Group Dance, IPL Auction |
| Fees | Online ₹100 UG / ₹150 PG. On-spot ₹150 UG / ₹200 PG |
| Included | Certificate, refreshment, lunch. Attractive cash prizes |
| Contacts | 4 student coordinators, 2 convenors, Head (NBS), Principal |

The flyer gives **no event descriptions, rules or per-event coordinators**, so none were invented. The event pages say they are not published yet. Add them in **Admin → Events → Edit** once approved (superadmin only).

## Assumptions to confirm

1. **Fee is charged once per student**, not per event (the flyer just says "registration fees"). To charge per event, change `Student.payment.amount` logic in `server/src/services/registrationService.js`.
2. **Online fee applies to website registrations**; the higher on-spot fee is shown for information.
3. **Payment is UPI with manual verification.** No payment gateway credentials were provided. If `UPI_ID` is set, the form shows a UPI QR and asks for the transaction reference (UTR); an admin marks it Verified/Rejected. Leave `UPI_ID` empty to disable.
4. **UG students can join UG + Common events; PG students PG + Common.** This is enforced on the server.
5. **Logo**: your Mind Merge logo is built in. Website files are `client/public/logo.png` (transparent cutout), `logo-mark.png` (bubble icon, used in the admin area) and `favicon.png`. Certificates use `server/assets/logo-badge.png` and emails use `server/assets/logo-email.png` (embedded, so it shows even when the mail app blocks images). To change it, replace these five files keeping the names.
6. **College logo**: the Nandha Engineering College logo is built in (`client/public/nec-logo.png` white version for the site, `server/assets/nec-logo.png` black version for certificates). **Optional extras**: drop PNGs into `server/assets/` and they appear on certificates automatically: `nbs-logo.png` (Nandha Business School), `signature-convenor.png`, `signature-head.png`, `signature-principal.png`.

## Local development

Requirements: Node 18+ and a MongoDB (a free MongoDB Atlas cluster, or local MongoDB).

```bash
# 1. Backend
cd server
cp .env.example .env        # then edit .env (see below)
npm install
npm run seed                # creates the 9 events + the first admin
npm run dev                 # http://localhost:5000

# 2. Frontend (new terminal)
cd client
npm install
npm run dev                 # http://localhost:5173  (proxies /api to port 5000)
```

Admin sign in: `http://localhost:5173/admin` with the `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `server/.env`. Change the password under Admin → Account.

If you are locked out, open a terminal in `server` and run `npm run reset-admin -- existing-email@example.com`. To correct the account email at the same time, add the new address: `npm run reset-admin -- existing-email@example.com new-email@example.com`. Enter the new password twice when prompted; input is hidden. The password must be at least 10 characters and include an uppercase letter, a lowercase letter, and a number. This updates the existing account and clears its login lockout.

### Setting up `server/.env`

Every value marked `CHANGE_ME` must be replaced. The server refuses to start while `MONGODB_URI` or `JWT_SECRET` are placeholders.

| Variable | How to get it |
|---|---|
| `MONGODB_URI` | MongoDB Atlas → create free cluster → Database Access: add a user → Network Access: allow `0.0.0.0/0` (needed for Render) → Connect → Drivers → copy the string and add `/mindmerge2k27` as the database name |
| `JWT_SECRET` | `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `SMTP_*`, `EMAIL_FROM` | Any SMTP provider. **Gmail**: turn on 2-step verification, create an App Password, then `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`, user = your address, pass = the 16-character app password. Gmail limits ~500 mails/day; for more use Brevo, SendGrid, Zoho or AWS SES |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Your first superadmin (password at least 10 characters) |
| `UPI_ID`, `UPI_PAYEE_NAME` | The UPI ID that should receive fees (optional) |
| `CLIENT_ORIGINS` | Comma separated list of site URLs allowed to call the API, e.g. `https://mindmerge2k27.vercel.app` |

Add more admins: `npm run create-admin -- "Name" someone@college.edu "StrongPassword123" coordinator`
Roles: **superadmin** can also add/edit events; **coordinator** manages participation, payments and certificates.

If SMTP is not configured the app still works, but every email is recorded as **failed** (and shown that way in the dashboard) and can be retried with one click once SMTP is set up. Nothing is silently skipped.

## How the workflow runs

1. Student registers (`/register`). The server validates, stores the student, creates one registration per event, each with a unique ID like `MM27-7K3Q9XZA`, and emails a confirmation.
2. Duplicates are blocked: same student + same event, same email with a different roll number, same roll number + college with a different email, or a reused payment reference.
3. Admin signs in and sets participation: Registered, Attended, Completed, Not completed.
4. Setting **Completed** automatically generates the certificate (unique ID `MM27-CERT-XXXXXXXXXX`), renders the PDF, emails it as an attachment and records the delivery status.
5. A unique database index plus an atomic "claim" before sending guarantee one certificate and one email per registration, even with parallel clicks. **Resend** is a deliberate, separate action. Failed emails show the error and a **Retry email** button.
6. Certificates can be downloaded manually from the dashboard. PDFs are regenerated identically from stored data (no files on disk, so Render's ephemeral disk is fine).

## Database (MongoDB collections)

| Collection | Purpose | Key fields |
|---|---|---|
| `students` | One per person | name, rollNumber, college, collegeKey, email (unique), level, payment{amount,status,transactionRef}. Unique on rollNumber + collegeKey |
| `events` | The events | slug (unique), name, category (UG/PG/Common), description, rules[], coordinators[], isActive, order |
| `registrations` | Student × event | registrationId (unique), student → students, event → events, confirmationEmail. Unique on student + event |
| `participationstatuses` | Status per registration | registration (unique), status, updatedBy, history[] |
| `certificates` | One per completed registration | registration (unique), certificateId (unique), snapshot{name, college, event, date}, email{status, sentAt, attempts, lastError, resendCount} |
| `adminusers` | Organizers | email, bcrypt passwordHash, role, lockout fields |

## Security

- Input validated with Zod on the server, and mirrored in the browser.
- Admin passwords hashed with bcrypt (cost 12); JWT sessions (12h); account locks for 15 minutes after 5 wrong passwords; login rate limit; constant-time response for unknown emails.
- Every `/api/admin/*` route needs a valid token; event editing needs the superadmin role.
- Helmet headers, strict CORS allow-list, 20 KB body limit, global + registration rate limits, honeypot field against bots.
- Secrets only in environment variables. Public endpoints expose only events and symposium info, never student data.
- CSV/Excel exports neutralise cells that start with `=`, `+`, `-`, `@` (formula injection). Search input is regex-escaped.

## Tests

```bash
cd server && npm test
```

The end-to-end test runs the real API against a MongoDB and a local SMTP server and checks: registration, validation, duplicate prevention (including concurrent submissions), admin auth/roles/lockout, no certificate before Completed, PDF generated and attached, one email despite 6 parallel clicks, resend, failed-email retry, bulk update, stats, filters, CSV/Excel export and that public routes leak nothing.
Set `TEST_MONGODB_URI` (default `mongodb://127.0.0.1:27018`) to point it at any MongoDB; it creates and drops its own database.

## Deployment

### 1. Database: MongoDB Atlas
Create the cluster and connection string as described above.

### 2. Backend: Render
1. Push this repository to GitHub.
2. Render → New → **Web Service** → pick the repo. Root directory `server`. Build command `npm install`. Start command `npm start`. Health check path `/api/health`.
3. Add all variables from `server/.env.example` under Environment. Set `NODE_ENV=production`, `TRUST_PROXY=1` and `CLIENT_ORIGINS=https://<your-vercel-domain>`.
4. After the first deploy open the Render **Shell** and run `npm run seed` (creates events and the admin), or run the seed locally with the production `MONGODB_URI`.
5. Note the service URL, e.g. `https://mind-merge-api.onrender.com`. Free instances sleep after inactivity; the first request can take ~50 seconds, so use a paid instance (or an uptime pinger on `/api/health`) before registrations open.

### 3. Frontend: Vercel
1. Vercel → Add New → Project → pick the repo. Root directory `client`. Framework preset Vite.
2. Environment variable `VITE_API_URL=https://mind-merge-api.onrender.com/api`.
3. Deploy. `client/vercel.json` already rewrites all routes to the SPA so `/events/best-ceo` and `/admin` work on refresh.
4. Put the Vercel URL into the backend's `CLIENT_ORIGINS` and redeploy the backend. Add a custom domain in Vercel if you have one (update `CLIENT_ORIGINS` too).

### 4. Final check before announcing
Register a test student with your own email, sign in to `/admin`, mark it Completed, confirm the certificate arrives, then delete test data (Atlas → Browse collections).

## Admin guide

- **Overview**: totals, pending/completed, certificates generated/emailed/failed, payment counts, event-wise bars, exports.
- **Registrations**: search by name, roll number or email; filter by college, event, participation, payment, certificate; change participation per row or in bulk; verify payment; Generate/Resend/Download certificate; export Excel/CSV of the current filter; event-wise workbook with one sheet per event.
- **Events**: see counts, download an event's list, and (superadmin) add or edit events, rules, descriptions, coordinators, or close an event.
