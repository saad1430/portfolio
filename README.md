# Developer Portfolio & Live CMS

A modern, customizable developer portfolio with a built-in owner editor, single-page A4 PDF CV generator, dynamic SEO & AI Discovery (`llm.txt` / JSON-LD), dual OAuth authentication (GitHub & Google), and pluggable storage (**MongoDB**, **MySQL**, or built-in local JSON NoSQL store).

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fsaad1430%2Fportfolio&env=ADMIN_GITHUB_LOGIN,ADMIN_GOOGLE_EMAIL,GITHUB_CLIENT_ID,GITHUB_CLIENT_SECRET,GOOGLE_CLIENT_ID,GOOGLE_CLIENT_SECRET,MONGODB_URI&envDescription=Configure%20at%20least%20one%20owner%20account%20and%20one%20OAuth%20provider%20to%20enable%20the%20Portfolio%20Editor.&project-name=developer-portfolio&repository-name=portfolio)

---

## Features

- **Zero-Flash First Paint:** Server-rendered layout width (`boxed` / `wide` + custom `%`/`px` max-width) and bootstrapped live portfolio content eliminate default-to-custom layout jumps on load.
- **Themes:** Supports Light, Dark (eye-friendly neutral charcoal), AMOLED Black, and System preference.
- **13-Category Portfolio Editor:**
  1. **Profile** — identity, role, location, contact links, and repository URL
  2. **Hero** — headline, bio, cover image upload/presets, and highlights strip
  3. **Experience** — reorderable work history with bullet points
  4. **Projects** — master-detail editor, categories, visibility labels, images, and repo links
  5. **Education** — degrees, institutions, periods, and notes
  6. **Certifications** — credentials and issuers
  7. **Technical Skills** — grouped skills with optional context
  8. **Contact Info** — customizable contact channels
  9. **Website Layout** — `boxed`/`wide` container width, section visibility toggles, and custom section headings
  10. **SEO / AIO** — custom metadata, keywords, AI summary, and crawler toggle
  11. **Contact Inbox** — view, delete, or clear contact form submissions
  12. **Backup / Import** — JSON export/import, SQL export (**empty schema only** or **schema + data & inquiries**), and reset to defaults
  13. **About** — repository link, creator credits, and live version/commit ID
- **Safe Editing Workflow:** Step-by-step **Undo**, **Discard** with confirmation, **Save**, and unsaved-changes warnings when closing the modal or browser tab.
- **Version Tracking:** Displays the app version and short Git commit ID in the Portfolio Editor subtext when signed in as owner.
- **Single-Page A4 CV PDF:** Dynamically generates a compact, balanced one-page resume PDF with clickable links directly from your live visible content.
- **Smart Login & Visitor Accounts:**
  - Guides you through **Step 1 (Default Owner User)** and **Step 2 (OAuth Credentials)** before showing login buttons.
  - Displays only the OAuth provider(s) you configure (**GitHub**, **Google**, or both).
  - Allows visitors to sign in to visit your GitHub profile, star the repository, or autofill the contact form — while strictly locking all editing/admin endpoints to the configured owner.
- **SEO & AI Discovery (AIO):** Dynamic OpenGraph/Twitter tags, Schema.org JSON-LD graph, `/robots.txt`, `/sitemap.xml`, `/llm.txt`, `/llms.txt`, and `/llms-full.txt`.

---

## Quick Start: Deploy on Vercel

1. Click the **Deploy with Vercel** button above (or import your fork in Vercel).
2. Keep **Root Directory** set to the repository root (`./`).
3. Add your required **Environment Variables** in Vercel (see below).
4. Finish deploying and copy your production URL (for example, `https://your-name.vercel.app`).
5. Register your OAuth callback URL (`https://your-name.vercel.app/auth/callback`) in GitHub and/or Google (see **OAuth Setup** below).
6. Redeploy if you added or updated environment variables after the first build.

> **Important:** For persistent data and sessions on Vercel serverless deployments, configure `MONGODB_URI` (recommended, e.g. free MongoDB Atlas cluster) or MySQL (`MYSQL_*`). Without an external database, serverless filesystems are ephemeral.

---

## Local Setup

### Prerequisites
- Node.js 20+ (or Bun)
- npm / bun
- Optional: MongoDB or MySQL database (falls back automatically to `data/` JSON store locally)

### Steps
```bash
git clone https://github.com/saad1430/portfolio.git
cd portfolio
npm install
cp .env.example .env
```

Fill in `.env` (at minimum **one owner variable** and **one OAuth provider**), then start the dev server:

```bash
npm run dev
```

Open `http://localhost:3000`.

### Scripts
- `npm run dev` — Run Express + Vite development server on port `3000`
- `npm run build` — Build production frontend bundle (`dist/`)
- `npm run start` — Start production Node server (`server.ts`)
- `npm run lint` — Run TypeScript type checking (`tsc --noEmit`)

---

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `ADMIN_GITHUB_LOGIN` | At least one owner var | Comma-separated GitHub username(s) granted owner/editor access. |
| `ADMIN_GOOGLE_EMAIL` | At least one owner var | Comma-separated Google email(s) granted owner/editor access. |
| `GITHUB_CLIENT_ID` | For GitHub login | Client ID from your GitHub OAuth App. |
| `GITHUB_CLIENT_SECRET` | For GitHub login | Client Secret from your GitHub OAuth App. |
| `GOOGLE_CLIENT_ID` | For Google login | Client ID from Google Cloud OAuth 2.0 Web Client. |
| `GOOGLE_CLIENT_SECRET` | For Google login | Client Secret from Google Cloud OAuth 2.0 Web Client. |
| `APP_URL` | Optional | Public base URL for OAuth callbacks (auto-detected on Vercel/hosts if omitted). |
| `STORAGE_ENGINE` | Optional | `auto` (default), `mongodb`, `mysql`, or `local-nosql`. |
| `MONGODB_URI` | Recommended on Vercel | MongoDB connection string (e.g. MongoDB Atlas `mongodb+srv://...`). |
| `MONGODB_DB_NAME` | Optional | MongoDB database name (default: `portfolio_cms`). |
| `MYSQL_HOST` | Optional | MySQL server hostname (tables are created automatically). |
| `MYSQL_PORT` | Optional | MySQL port (default: `3306`). |
| `MYSQL_USER` | Optional | MySQL username. |
| `MYSQL_PASSWORD` | Optional | MySQL password. |
| `MYSQL_DATABASE` | Optional | MySQL database name. |
| `DISCORD_WEBHOOK_URL` | Optional | Discord HTTPS webhook URL to receive instant contact form alerts. |
| `SLACK_WEBHOOK_URL` | Optional | Slack incoming webhook URL (`hooks.slack.com`) for contact alerts. |
| `CUSTOM_WEBHOOK_URL` | Optional | Custom HTTPS endpoint to receive JSON contact inquiry payloads. |
| `CUSTOM_WEBHOOK_SECRET` | Optional | HMAC-SHA256 signing secret sent as `X-Webhook-Signature` for custom webhooks. |
| `RESEND_API_KEY` | Optional | Resend API key for sending contact form email alerts (used when paired with `CONTACT_EMAIL_FROM`). |
| `SMTP_HOST` | Optional | SMTP server hostname for sending contact form email alerts via Nodemailer. |
| `SMTP_PORT` | Optional | SMTP port (default: `587`; port `465` enables TLS automatically). |
| `SMTP_SECURE` | Optional | Set `true` or `false` to override automatic TLS detection for SMTP. |
| `SMTP_USER` | Optional | SMTP username (required when authenticating with SMTP). |
| `SMTP_PASS` | Optional | SMTP password or app password. |
| `CONTACT_EMAIL_FROM` | Optional | Sender address (e.g. `Portfolio <noreply@yourdomain.com>`). Defaults to `SMTP_USER` for SMTP. |
| `CONTACT_EMAIL_TO` | Optional | Recipient email (or comma-separated emails) for contact alerts. Defaults to your profile email. |

> Never commit your `.env` file or real secrets to GitHub.

---

## OAuth Setup (Required for Login)

You can configure **GitHub**, **Google**, or **both**. If only one is configured, the login modal displays only that button.

### Callback URL
Use your exact site origin followed by `/auth/callback`:
- Local: `http://localhost:3000/auth/callback`
- Vercel: `https://<your-domain>.vercel.app/auth/callback`

### Option A: GitHub OAuth App
1. Go to **GitHub → Settings → Developer settings → OAuth Apps → New OAuth App**.
2. Set **Homepage URL** to your site URL (e.g. `https://<your-domain>.vercel.app`).
3. Set **Authorization callback URL** to `https://<your-domain>.vercel.app/auth/callback`.
4. Copy the generated **Client ID** and **Client Secret** into `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`.
5. Set `ADMIN_GITHUB_LOGIN` to your GitHub username.

### Option B: Google OAuth Client
1. Go to **Google Cloud Console → APIs & Services → Credentials**.
2. Configure your **OAuth consent screen** if prompted.
3. Click **Create Credentials → OAuth client ID** and choose **Web application**.
4. Under **Authorized redirect URIs**, add `https://<your-domain>.vercel.app/auth/callback`.
5. Copy the **Client ID** and **Client Secret** into `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
6. Set `ADMIN_GOOGLE_EMAIL` to your verified Google email.

---

## Database Options

- **MongoDB (`STORAGE_ENGINE=mongodb` or `auto` with `MONGODB_URI`):** Stores portfolio data, contact inquiries, uploaded images, and durable 7-day login sessions. Recommended for Vercel and cloud hosts.
- **MySQL (`STORAGE_ENGINE=mysql` or `auto` with `MYSQL_*`):** Automatically creates `portfolio_documents`, `inquiries`, `uploaded_assets`, and `auth_sessions` tables. You can also export an empty schema or full seed `.sql` file from **Backup / Import → Export SQL (.sql)**.
- **Local NoSQL (`local-nosql`):** Automatically used when no remote database is reachable; stores JSON files in `data/` (excluded from Git).

---

## SEO & AI Discovery Endpoints

All endpoints update dynamically from your saved portfolio data:

- `/robots.txt` — Search and AI crawler rules (toggleable from **SEO / AIO**)
- `/sitemap.xml` — Dynamic sitemap whose `<lastmod>` timestamp updates automatically whenever you save or reset changes
- `/llm.txt` & `/llms.txt` — Concise AI-readable profile summary
- `/llms-full.txt` — Extended AI-readable portfolio context

---

## Credits

Template designed and built by **Muhammad Saad ([saad1430](https://github.com/saad1430))**.  
Source repository: [github.com/saad1430/portfolio](https://github.com/saad1430/portfolio)
