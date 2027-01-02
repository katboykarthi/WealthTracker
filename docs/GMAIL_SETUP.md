# Gmail Import Setup Guide (Single-User, Read-Only)

This guide sets up the **Phase 1 Gmail sync server** (`server/gmail/`) using a **new, dedicated Google Cloud project** configured with the **Personal** user type, signed in as your own Gmail account.

> [!IMPORTANT]
> - Never commit `.env` files, OAuth client secrets, refresh tokens, encryption keys, or your personal email address to Git.
> - Only `https://www.googleapis.com/auth/gmail.readonly` is requested. Broader scopes are rejected by the server.
> - Raw email bodies are never stored. No Gmail-derived record (even after approval) is sent to any AI model.

---

## 1. Create a New Google Cloud Project (Personal User Type)

1. Sign in to [Google Cloud Console](https://console.cloud.google.com/) **using the same Gmail account** you want WealthTracker to read.
2. Create a **new project** (for example: `wealthtracker-gmail-readonly`).
   - Do not enable billing unless you later choose a host that requires it (such as Cloud Run).
3. Go to **APIs & Services → Library**, search for **Gmail API**, and click **Enable**.
4. Go to **Google Auth Platform → Overview** (or **OAuth consent screen**):
   - Choose **User Type: Personal** *(if shown as Audience options, select **External** and leave publishing status in **Testing** — single-user personal apps do not need verification and only listed test users can connect)*.
   - Fill in the App name (e.g. `WealthTracker Personal Reader`), User support email, and Developer contact email using your Gmail address.
5. Under **Data Access → Scopes**:
   - Add **only** `https://www.googleapis.com/auth/gmail.readonly`.
   - Do **not** add `gmail.modify`, `gmail.send`, `gmail.compose`, or `https://mail.google.com/`.
6. Under **Audience → Test users** (if in External/Testing mode):
   - Add your single Gmail address.

> [!NOTE]
> Google OAuth apps in **Testing** mode issue refresh tokens that expire after 7 days unless published. WealthTracker handles expired/revoked tokens automatically by marking the connection as **Needs reconnect** in **Tools → Import → Gmail**.

---

## 2. Create a Server-Side OAuth 2.0 Web Client

1. Go to **Google Auth Platform → Clients → Create Client** (or **APIs & Services → Credentials → Create Credentials → OAuth client ID**).
2. Choose **Web application**.
3. Add **Authorized redirect URIs**:
   - Local testing: `http://localhost:8787/api/gmail/oauth/callback`
   - Deployed free-tier host: `https://<your-sync-host>/api/gmail/oauth/callback`
4. Copy the **Client ID** and **Client Secret** into your server environment (never into frontend env vars or GitHub Pages secrets).

---

## 3. Generate External Encryption Keys (Outside Firestore)

Generate a 32-byte AES-256-GCM encryption key (and a separate key reserved for Phase 3 PDF passwords) and keep them **outside Firestore** (server env vars or a secret manager):

```bash
openssl rand -hex 32   # GMAIL_TOKEN_ENCRYPTION_KEY
openssl rand -hex 32   # GMAIL_PDF_ENCRYPTION_KEY (Phase 3)
openssl rand -hex 24   # GMAIL_CRON_SECRET
```

---

## 4. Run the Sync Server (Free-Tier Options)

Install dependencies inside `server/gmail/`:

```bash
cd server/gmail
npm install
cp .env.example .env
# Fill in GMAIL_ALLOWED_EMAIL, OAuth credentials, encryption keys, GMAIL_CRON_SECRET, and FIREBASE_PROJECT_ID
npm start
```

### Free-Tier Hosting & Scheduling Notes
- **Self-hosted / always-on free VM** (e.g., Oracle Cloud Always Free or home server): run `node src/server.mjs` behind HTTPS with `GMAIL_INTERNAL_SCHEDULER=true`, or trigger `POST /api/gmail/cron/sync` with header `x-cron-secret: <GMAIL_CRON_SECRET>` from a systemd timer / cron.
- **Container free-tier hosts** (uses `server/gmail/Dockerfile`): deploy the image and configure an external free scheduler (such as `cron-job.org` or GitHub Actions) to `POST /api/gmail/cron/sync` with header `x-cron-secret`.
- **Cloud Run + Cloud Scheduler**: fits inside the always-free monthly quota for one user, **but requires enabling a billing account (Blaze)**. Do not enable billing unless you explicitly decide to.

---

## 5. Firestore Security Rules

Updated rules live in [firestore.rules](../firestore.rules). Before releasing them to production (`karthick-wealth-tracker`):

1. Ensure the `firebase-rules-auditor` audit scores **≥ 4**.
2. Deploy only with your explicit approval:
   ```bash
   gcloud alpha firebase security-rules release --project=karthick-wealth-tracker --source=firestore.rules
   ```

---

## 6. Connect in WealthTracker

1. Open WealthTracker (**Tools → Import → Gmail**).
2. Enter your sync server URL (for example `http://localhost:8787` locally or `https://<your-sync-host>`) and click **Save URL**. Only the origin is stored in `localStorage`.
3. Click **Connect Gmail**, sign in with your allowlisted Gmail account, and approve **read-only** access.
4. Click **Sync now** to run the initial **90-day** scan. Subsequent syncs run incrementally via Gmail `historyId` (and rescan safely without duplicates if `historyId` expires).
5. Use **Automatic sync frequency** to set your schedule, and inspect **Sync history** for counts and safe error codes.
6. To disconnect, click **Disconnect** and confirm — this revokes Google access, deletes encrypted tokens and all sync records, and removes every approved Gmail-derived transaction from WealthTracker.
