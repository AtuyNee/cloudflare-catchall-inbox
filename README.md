<div align="center">

**English** | [Bahasa Indonesia](README.id.md)

# 📬 Cloudflare Catch-all Inbox

**Turn any address on your domain into a private, searchable inbox — powered by Cloudflare Email Routing, Workers, and D1.**

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/AtuyNee/cloudflare-catchall-inbox)

[![GitHub stars](https://img.shields.io/github/stars/AtuyNee/cloudflare-catchall-inbox?style=flat-square)](https://github.com/AtuyNee/cloudflare-catchall-inbox/stargazers)
[![GitHub forks](https://img.shields.io/github/forks/AtuyNee/cloudflare-catchall-inbox?style=flat-square)](https://github.com/AtuyNee/cloudflare-catchall-inbox/network/members)
[![GitHub issues](https://img.shields.io/github/issues/AtuyNee/cloudflare-catchall-inbox?style=flat-square)](https://github.com/AtuyNee/cloudflare-catchall-inbox/issues)
[![License: MIT](https://img.shields.io/github/license/AtuyNee/cloudflare-catchall-inbox?style=flat-square)](LICENSE)
[![CI](https://img.shields.io/github/actions/workflow/status/AtuyNee/cloudflare-catchall-inbox/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/AtuyNee/cloudflare-catchall-inbox/actions)

![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F6821F?style=flat-square&logo=cloudflare&logoColor=white)
![Cloudflare D1](https://img.shields.io/badge/Cloudflare-D1-F6821F?style=flat-square&logo=cloudflare&logoColor=white)
![Email Routing](https://img.shields.io/badge/Email-Routing-315EFB?style=flat-square)
![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-339933?style=flat-square&logo=node.js&logoColor=white)

<img src="docs/preview-desktop.en.jpg" alt="Catch-all Inbox desktop preview with synthetic example data" width="920">

<sub>Synthetic preview with example data. No real email is shown. The banner is the maintainer's personal one — you can upload your own from Settings, see below.</sub>

<p>
<img src="docs/preview-mobile.en.jpg" alt="Catch-all Inbox mobile preview with synthetic example data" width="300">
<img src="docs/preview-desktop-dark.en.jpg" alt="Catch-all Inbox dark mode preview with synthetic example data" width="560">
</p>

</div>

---

Use a different address for every service — `github@example.com`, `shop@example.com`, `signup@example.com` — and read everything from one small web inbox, a JSON API, or the included CLI. It is especially handy for verification codes, sign-up aliases, and keeping your main mailbox address out of random forms.

> [!IMPORTANT]
> This is a **receiving-first** inbox. Sending/replying is optional and stays off until you connect a sending provider (see [Sending & replying](#️-sending--replying-optional)); it is not a replacement for a full mailbox provider. Anyone who can send mail to your catch-all domain can put messages in it, so protect the access code and review your Email Routing rules carefully.

## ✨ Features

- **Catch-all receiving** through Cloudflare Email Routing and a Worker `email()` handler.
- **Web inbox** served as static assets from the same Worker, styled as a Web 1.0 anime community site (bordered modules, page margins, flat colors, a mascot, digit counters, 88x31 badges): search, alias filter tabs, one-tap OTP copy from the list, auto-refresh that preserves your place, full-screen mobile detail, dark mode, keyboard shortcuts, token management. UI language is English by default, with an Indonesian toggle (Indonesian is selected automatically when the browser language is Indonesian).
- **Safer HTML rendering**: email HTML is shown in a sandboxed iframe without scripts; images are shown by default with a per-email hide-images toggle.
- **Optional sending & replying** through a provider API (Resend today): compose, one-click reply with threading headers, Sent folder in D1, `send` scope with alias limits and rate limits. Off until you install the generic `MAIL_SEND_API_KEY` secret.
- **JSON API + OpenAPI** for listing, searching, waiting for, reading, deleting, and (when enabled) sending email.
- **Long-poll wait endpoint** for verification-code workflows, plus a CLI that can wait longer by polling.
- **Two access paths**:
  - one shared `ACCESS_CODE` Worker secret for simple personal use;
  - scoped API tokens (`read`, `delete`, `send`, `admin`) with alias patterns, expiry, and revocation.
- **Alias restrictions** such as `github.*`, `service@example.com`, `bank@*`, or `*`.
- **Audit log** for token creation/revocation, email deletion, attachment downloads, and sends.
- **Retention cleanup** during ingestion, configurable with `RETENTION_DAYS`.
- **Optional forwarded copy** to a verified destination address with `FORWARD_COPY_TO`.
- **Optional R2 attachment storage**. Without R2, attachment metadata is kept but file contents are not stored.
- **No build step** for the UI and no database server to operate.

## 🧩 Design skill included

The Web 1.0 anime design language of this UI is documented as an agent skill at [`.claude/skills/retro-web1-anime-ux/SKILL.md`](.claude/skills/retro-web1-anime-ux/SKILL.md) — flat border play, page margins, no emboss, stable colors, moe essence, high-value UX, with VNDB/nyaa/4chan/Discuz/moe-desktop as references. Point Claude Code (or any SKILL.md-aware agent) at it to restyle the inbox or build sibling pages in the same language.

## 🎨 Make it yours: banner

No code edits needed. The site title, intro text, and placeholders follow your `MAIL_DOMAIN` automatically. For the banner, log in with your access code, open the settings menu, and upload an image (1600x400, 4:1, WebP/PNG/JPG, max 512 KB) under **Personal banner** — it is stored in D1 and appears immediately, no redeploy. Removing it is one click in the same place. (Dropping a static `public/banner.webp` file still works as a fallback.) Without a banner, the slot removes itself and the header is just the site title.

## 🏗️ Architecture

```mermaid
flowchart LR
    Sender["Any sender"] -->|"SMTP"| Routing["Cloudflare Email Routing<br/>catch-all rule"]
    Routing --> Worker["Worker email() handler"]
    Worker --> Parse["postal-mime parser"]
    Parse --> D1[("D1<br/>emails · tokens · audit")]
    Parse -.->|"optional"| R2[("R2<br/>attachment contents")]
    Worker -.->|"optional forwarded copy"| Forward["Verified destination"]

    Browser["Web inbox"] --> API["Worker fetch() API"]
    CLI["CLI / scripts / AI agent"] --> API
    API --> D1
    API -.-> R2
    API -.->|"optional send/reply"| Provider["Sending provider API<br/>(Resend)"]
```

The Worker has two entry points:

- `email(message, env)` receives routed mail, parses it, stores text/HTML/headers and attachment metadata in D1, optionally stores attachment contents in R2, and optionally forwards a copy.
- `fetch(request, env)` serves the static inbox and the `/api/*` JSON API. When a sending provider is configured, it also sends/replies through the provider API and stores sent mail in D1.

## 🚀 Quick start: Deploy to Cloudflare

You need:

- a Cloudflare account;
- a domain/zone in that account for Email Routing;
- a GitHub or GitLab account for the repository Cloudflare creates for you.

1. Click **Deploy to Cloudflare** above.
2. On the setup page, choose the repository and Worker names.
3. Fill in the prompted values:
   - `ACCESS_CODE`: a long random secret you generate yourself, for example with `openssl rand -hex 32`. This is stored as a Worker secret; do not commit it.
   - `MAIL_DOMAIN`: your domain, for example `example.com`.
   - `ACCESS_CODE_SCOPES`: usually `read,delete,admin` for your own shared code.
   - `FORWARD_COPY_TO`: optional verified destination address, or leave it empty.
4. Deploy. Cloudflare provisions the D1 database from `wrangler.toml`, updates the placeholder database ID in your new repository, and the `deploy` script applies D1 migrations before deploying the Worker.
5. Open the deployed Worker URL and sign in with your `ACCESS_CODE`.
6. Finish the Email Routing steps below. **The deploy button does not configure Email Routing or your custom domain for you.**

## 📥 Configure Email Routing catch-all

Do this only after the Worker and D1 database are deployed successfully. If the domain already receives mail, review existing MX records and routing rules first so you do not break current delivery.

1. In the Cloudflare dashboard, open your domain zone.
2. Go to **Email → Email Routing** and enable it if needed. Cloudflare will ask you to add/confirm the required MX and SPF records.
3. If you use `FORWARD_COPY_TO`, first add and verify that destination address under Email Routing destination addresses.
4. Open **Email Routing → Routing rules**.
5. Edit the **Catch-all address** rule:
   - Action: **Send to a Worker**
   - Destination: this project's Worker, usually `cloudflare-catchall-inbox`
   - Enable the rule.
6. Send a test message to a unique alias such as `test-1234@example.com`.
7. Open the web inbox or run the CLI `list` command and confirm the message arrived.

Specific routing rules are evaluated before the catch-all rule, so keep any existing per-address rules you still need.

### Custom domain for the inbox UI

The Worker is available on its `workers.dev` URL by default. To use a hostname such as `inbox.example.com`:

1. Open **Workers & Pages → your Worker → Settings → Domains & Routes**.
2. Add a custom domain, for example `inbox.example.com`.
3. Wait for Cloudflare to create the DNS record and certificate.
4. Use that URL as `INBOX_URL` for the CLI/API.

## 🛠️ Manual setup with Wrangler

```bash
git clone https://github.com/AtuyNee/cloudflare-catchall-inbox.git
cd cloudflare-catchall-inbox
npm ci
```

Create the D1 database and copy its ID into `wrangler.toml`:

```bash
npx wrangler d1 create cloudflare-catchall-inbox
# Edit wrangler.toml: replace REPLACE_WITH_D1_DATABASE_ID
```

Set the shared access code as a Worker secret:

```bash
npx wrangler secret put ACCESS_CODE
```

Then apply migrations and deploy:

```bash
npm run deploy
```

`npm run deploy` runs `wrangler d1 migrations apply DB --remote` first, then `wrangler deploy`. The migration command references the **binding name** (`DB`), so it still works if you rename the database during one-click setup.

### Local development

```bash
cp .dev.vars.example .dev.vars
# Edit .dev.vars and set a local ACCESS_CODE. Never commit .dev.vars.
npm run db:migrate:local
npm run dev
```

Run checks and tests:

```bash
npm run check
```

## ⚙️ Configuration

### Worker variables

| Name | Default | Purpose |
| --- | --- | --- |
| `MAIL_DOMAIN` | `example.com` | Domain shown in the UI and returned by `/api/health`. Set it to your catch-all domain. |
| `MAX_EMAIL_BYTES` | `10485760` | Reject incoming messages larger than this many bytes. |
| `RETENTION_DAYS` | `90` | Delete email older than this during ingestion. Set `0` to disable retention cleanup. |
| `ACCESS_CODE_SCOPES` | `read,delete,admin` | Scopes granted to the shared `ACCESS_CODE`. |
| `FORWARD_COPY_TO` | empty | Optional verified destination address that also receives a forwarded copy. |
| `MAIL_SEND_PROVIDER` | `resend` | Sending provider adapter for the optional send/reply feature. Only `resend` is implemented; unknown values keep sending off with `503 send_provider_unsupported`. |

### Secrets

| Name | Required | Purpose |
| --- | --- | --- |
| `ACCESS_CODE` | Yes, for shared-code login | Long random code stored as a Worker secret. Anyone with it receives the configured scopes. |
| `MAIL_SEND_API_KEY` | No | Generic API key of the sending provider selected by `MAIL_SEND_PROVIDER`. Without it, sending is disabled. `RESEND_API_KEY` is accepted as a fallback name for Resend only. |

Set or rotate it with:

```bash
npx wrangler secret put ACCESS_CODE
```

Rotating `ACCESS_CODE` immediately revokes the old shared code for everyone. Scoped API tokens stored in D1 are separate and remain valid until they expire or are revoked.

### Optional R2 attachments

By default, attachment **metadata** is stored in D1, but attachment **contents** are not saved and downloads return `not_stored`.

To store contents:

1. Create an R2 bucket.
2. Uncomment the `[[r2_buckets]]` block in `wrangler.toml` and set `bucket_name`.
3. Redeploy.

Only attachments received after R2 is enabled will have downloadable contents.

## ✉️ Sending & replying (optional)

Receiving works out of the box. **Sending is opt-in**: connect an email-sending provider and the inbox becomes two-way — a **[write]** button, a **[reply]** button on every email with recipient/subject/sender pre-filled and proper threading headers, and a **Sent** folder stored in D1. Replies to your sent mail land back in the same catch-all inbox.

The provider is selected with the `MAIL_SEND_PROVIDER` variable and its API key lives in one **generic** Worker secret, `MAIL_SEND_API_KEY`, so the secret name is not tied to a single service. Currently implemented: **Resend**. If `MAIL_SEND_PROVIDER` names a provider without an adapter yet, sending stays off and the API answers `503 send_provider_unsupported` instead of failing silently.

> [!NOTE]
> Without the secret, sending is completely disabled: no compose/reply/Sent UI, and `POST /api/send` answers `503 send_not_configured`. Nothing else changes.

### Step 1 — Create a provider account and verify your sending domain

Using Resend as the example:

1. Create a [Resend](https://resend.com) account (the free tier is enough for personal use) and add your domain under **Domains → Add Domain**. Use the same domain as `MAIL_DOMAIN`.
2. Resend shows DNS records to add in Cloudflare DNS for your zone — typically a **DKIM** TXT record (`resend._domainkey`), plus SPF-related CNAME records for the return path (for example `send` and a tracking/return-path subdomain). Copy the exact values Resend gives you; they differ per account and region.
3. Add a **DMARC** TXT record if you do not have one yet, starting in monitoring mode:
   - Name: `_dmarc`
   - Value: `v=DMARC1; p=none;`
4. Wait until Resend marks the domain **Verified** (usually minutes).

> [!WARNING]
> Do **not** touch the root MX records or the root SPF TXT record that Cloudflare Email Routing installed — those keep receiving working. Sending records live on subdomains (`resend._domainkey`, `send`, …) and coexist with Email Routing. If you already have a DMARC record, keep it; do not add a second one.

### Step 2 — Create a sending-only API key

In Resend, go to **API Keys → Create API Key**:

- Permission: **Sending access** (not Full access).
- Domain restriction: your verified domain only.

Copy the key when it is shown — it is displayed once. Never paste it into this repository, an issue, or a chat.

### Step 3 — Install the key on the Worker

Dashboard path: **Cloudflare → Workers & Pages → your Worker → Settings → Variables and Secrets → Add**:

1. Type: **Secret** (not plaintext Text).
2. Name: `MAIL_SEND_API_KEY`
3. Value: the provider API key from step 2.
4. Save / deploy.

Optionally also set the plain variable `MAIL_SEND_PROVIDER` (default `resend`). For backwards compatibility, a secret named `RESEND_API_KEY` is accepted as a fallback when the provider is Resend, but the generic name is recommended so switching providers later does not require renaming secrets.

With Wrangler instead:

```bash
npx wrangler secret put MAIL_SEND_API_KEY
```

### Step 4 — Verify it is active and send a first test

Check the configuration through the API:

```bash
curl -H "Authorization: Bearer $INBOX_CODE" "$INBOX_URL/api/me"
```

You should see `"send_configured": true`, `"can_send": true` (for a token with the `send` or `admin` scope), and `"send_provider": "resend"`. Then reload the web inbox: the **[write]** button, **Sent** tab, and **[reply]** button appear.

Send the first test **to an alias on your own domain** (for example `tes@example.com`) from the compose form, then confirm it shows up in both the Sent folder and the inbox, with DKIM/SPF/DMARC passing in the received headers.

### Who may send: the `send` scope

- Sending requires the **`send`** scope (`admin` implies it). Existing `read`-only tokens cannot send.
- The sender address must be on `MAIL_DOMAIN` **and** match the token's alias patterns, so a token limited to `github.*` can only send as `github.*@example.com`.
- Rate limit: **20 sends/hour and 90/day per token**, deliberately below typical free-tier quotas. Excess sends answer `429 send_rate_limited`.
- Every send is written to the audit log (`email.send`) and stored in the Sent folder, including body text. Plain text only for now: no HTML, attachments, CC/BCC, or server-side drafts.
- The shared `ACCESS_CODE` with default scopes can send as **any** alias. If you share the code with other people or agents, prefer separate alias-limited `send` tokens for them (see [Access model](#-access-model)).

Create an alias-limited sending token:

```bash
curl -X POST "$INBOX_URL/api/tokens" \
  -H "Authorization: Bearer $INBOX_CODE" \
  -H "content-type: application/json" \
  -d '{
    "name": "AI agent sender",
    "scopes": ["read", "send"],
    "alias_patterns": ["github.*"],
    "expires_in_days": 30
  }'
```

### Sending through the API

New message (`from_alias` is completed with `@MAIL_DOMAIN`; max 5 recipients, subject ≤ 200 chars, body ≤ 50,000 chars):

```bash
curl -X POST "$INBOX_URL/api/send" \
  -H "Authorization: Bearer $INBOX_CODE" \
  -H "content-type: application/json" \
  -d '{
    "from_alias": "github.service",
    "to": "person@example.org",
    "subject": "Hello",
    "text": "Letter body"
  }'
```

Reply to a received email — recipient, `Re:` subject, sender alias, and `In-Reply-To`/`References` threading headers are filled in from the original; any field you pass overrides the default:

```bash
curl -X POST "$INBOX_URL/api/send" \
  -H "Authorization: Bearer $INBOX_CODE" \
  -H "content-type: application/json" \
  -d '{
    "in_reply_to_email_id": "<id-from-GET-/api/emails>",
    "text": "Thanks for writing — here is my reply."
  }'
```

Sent mail is readable through `GET /api/sent` and `GET /api/sent/:id` (`read` or `send` scope, alias patterns apply to the sender address). A `201` response means the provider accepted the message; it is not proof the recipient read it.

### New-domain reputation: expect some spam-folder landings

A brand-new sending domain has **no reputation**, so early mail — especially very short test messages, or copies forwarded onward to Gmail — may land in spam even with DKIM/SPF/DMARC all passing. That is normal and usually improves as you send real mail and get replies. Help it along:

- Mark your own test mail **“Not spam”** in the receiving mailbox and reply to it once, creating a two-way thread.
- Start with real, substantive messages to people who expect them; avoid bulk or identical sends.
- Keep volume low at first; the built-in rate limit already helps.
- After a few weeks of clean sending, consider tightening DMARC from `p=none` to `p=quarantine`.

## 🔑 Access model

### Shared access code

The simplest path is one `ACCESS_CODE` secret. It can be used in the web UI, as `Authorization: Bearer <code>`, as `x-access-code`, or through the CLI `INBOX_CODE` environment variable.

This is convenient, but treat it like a password. If the default scopes include `admin`, anyone with the code can create/revoke tokens and read/delete all mail.

### Scoped API tokens

For friends, scripts, or AI agents, create separate tokens from the web UI admin panel or the API. Tokens support:

- scopes: `read`, `delete`, `send`, `admin` (`admin` implies the others; `send` is required to send/reply when a provider is configured);
- alias patterns: `*`, `*@*`, `*@example.com`, `service@*`, `service@example.com`, `github.*`, or an exact local part;
- optional expiry;
- revocation;
- last-used tracking.

Only the SHA-256 hash of each token is stored in D1. The plaintext token is shown once at creation.

### Bootstrap an admin token instead

If you do not want to use a shared access code, you can bootstrap an admin token directly into D1:

```bash
npm run bootstrap:admin -- "Admin"
npx wrangler d1 execute DB --remote --file=.secrets/bootstrap-admin.sql
```

The script writes the plaintext token and SQL hash file under `.secrets/` with mode `600` and does not print the token. Save the token in a password manager, then delete `.secrets/`.

## 💻 CLI

The CLI needs your inbox URL and a code/token:

```bash
export INBOX_URL=https://inbox.example.com
export INBOX_CODE='your-access-code-or-token'

node scripts/inbox.mjs health
node scripts/inbox.mjs me
node scripts/inbox.mjs list --receiver service@example.com --limit 20
node scripts/inbox.mjs search verification --sender github.com
node scripts/inbox.mjs wait --receiver service@example.com --timeout 180
node scripts/inbox.mjs get <email-id>
node scripts/inbox.mjs delete <email-id>
node scripts/inbox.mjs tokens
```

`wait` repeatedly calls the API long-poll endpoint until a matching email arrives or the timeout expires. Output is JSON, so it composes well with `jq` and automation.

## 🔌 API summary

Base URL: your Worker URL, for example `https://inbox.example.com`.

Authentication: `Authorization: Bearer <ACCESS_CODE-or-token>` or `x-access-code: <code>`.

| Method | Endpoint | Scope | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | public | Health check and configured mail domain |
| `GET` | `/api/openapi.json` | public | OpenAPI document |
| `GET` | `/api/me` | any token | Current token identity, scopes, alias patterns, and send configuration (`send_configured`, `can_send`, `send_provider`) |
| `GET` | `/api/emails` | `read` | List/search email. Query: `q`, `receiver`, `sender`, `since`, `before`, `limit` |
| `GET` | `/api/emails/wait` | `read` | Long-poll up to 25 seconds for a matching email |
| `GET` | `/api/emails/:id` | `read` | Full email detail and attachment metadata |
| `DELETE` | `/api/emails/:id` | `delete` | Delete an email and stored attachment objects |
| `GET` | `/api/attachments/:id/download` | `read` | Download attachment contents when R2 storage is enabled |
| `GET` | `/api/tokens` | `admin` | List token metadata |
| `POST` | `/api/tokens` | `admin` | Create a scoped token; plaintext shown once |
| `DELETE` | `/api/tokens/:id` | `admin` | Revoke a token |
| `GET` | `/api/audit` | `admin` | Recent audit log entries |
| `POST` | `/api/send` | `send` | Send or reply (`in_reply_to_email_id`); `503 send_not_configured` when no provider key is installed |
| `GET` | `/api/sent` | `read`/`send` | List/search sent email |
| `GET` | `/api/sent/:id` | `read`/`send` | Sent email detail |

Example:

```bash
curl -H "Authorization: Bearer $INBOX_CODE" \
  "$INBOX_URL/api/emails?receiver=service@example.com&limit=20"
```

Create a read-only, alias-limited token:

```bash
curl -X POST "$INBOX_URL/api/tokens" \
  -H "Authorization: Bearer $INBOX_CODE" \
  -H "content-type: application/json" \
  -d '{
    "name": "AI agent",
    "scopes": ["read"],
    "alias_patterns": ["github.*"],
    "expires_in_days": 30
  }'
```

## 🔐 Security and privacy

- **Email contents live in D1.** Protect your Cloudflare account with MFA and limit dashboard access.
- **The shared code is powerful.** Prefer scoped, alias-limited, expiring tokens for other people and automation. With sending enabled and default scopes, anyone holding the shared code can also **send as any alias** on your domain — hand out alias-limited `send` tokens instead, and treat the provider API key like a password (sending-only, domain-restricted).
- **Tokens are hashed at rest.** Plaintext API tokens are shown once; store them in a password manager or secret manager.
- **The UI stores the token in `sessionStorage` by default**, so it disappears when the tab closes; the login form's "remember on this device" option switches to `localStorage` for convenience on your own devices.
- **HTML email is sandboxed** (no scripts). External images are shown by default, which means sender tracking pixels load too; each email has a hide-images toggle if you prefer not to load them.
- **No CORS is enabled.** Call the API from a CLI/server, not from a public website with an embedded token.
- **Rate limiting is intentionally simple** in the Worker. For a public-facing deployment, consider Cloudflare WAF/rate-limiting rules for `/api/*`.
- **Catch-all means catch-all.** Spam and misaddressed mail will arrive too. Retention cleanup helps, but this is not a spam-filtered mailbox.
- **Forwarding copies leave the Worker.** Only set `FORWARD_COPY_TO` to a verified destination you control.
- **Audit logs do not store email bodies or token plaintext**, but they do store actor metadata, IP address, and user agent for audited actions.

## 💾 Backup and re-setup

This repository is the reusable template: code, UI, CLI, D1 migration, and configuration shape. It intentionally contains **no** live database ID, access code, token, forwarding address, or email data.

To recreate the system on a new account/domain:

1. Deploy with the button or Wrangler.
2. Set a new `ACCESS_CODE`.
3. Configure Email Routing catch-all to the new Worker.
4. Add a custom domain if wanted.
5. Recreate scoped tokens as needed.

Email data itself is not in Git. If the inbox becomes important, export/backup D1 on your own schedule and test restoring it. Do not back up plaintext tokens.

## ❓ Troubleshooting

### The Worker deployed, but no email arrives

- Confirm Email Routing is enabled on the correct zone.
- Confirm the catch-all rule action is **Send to a Worker** and points to this Worker.
- Check that MX/SPF records Cloudflare requested are present and not conflicting with another mail provider.
- Send to a unique alias and check Worker logs/observability for the `email()` handler.
- Remember: specific routing rules run before catch-all.

### Login says the token is invalid

- Confirm you are using the current `ACCESS_CODE` secret or a non-expired, non-revoked API token.
- If you rotated `ACCESS_CODE`, old shared-code sessions stop working.
- For scoped tokens, check alias patterns: a valid token may still see zero emails if its aliases do not match.

### API returns `401` or `403`

- `401`: missing/invalid/expired/revoked code or token.
- `403`: the token lacks the required scope, for example trying to delete with a `read` token.

### Attachment download says `not_stored`

R2 was not enabled when the email arrived, so only metadata was saved. Enable the R2 binding and redeploy; future attachments will be stored.

### D1 table missing / migration error

Run migrations against the binding:

```bash
npm run db:migrate:remote
```

For manual deploys, make sure `database_id` in `wrangler.toml` is the real D1 ID, not the placeholder.

### Compose/reply buttons do not appear, or sending returns `503`

- `send_not_configured`: the `MAIL_SEND_API_KEY` secret is not installed on the Worker (or was installed as plaintext Text instead of Secret). See [Sending & replying](#️-sending--replying-optional) step 3, then check `/api/me`.
- `send_provider_unsupported`: `MAIL_SEND_PROVIDER` names a provider without an adapter yet. Use `resend`.
- Buttons hidden but `send_configured` is true: your token lacks the `send`/`admin` scope (`can_send` will be false).

### Sent mail lands in the recipient's spam folder

Check DKIM/SPF/DMARC pass in the received headers first. If they pass, it is usually new-domain reputation — see [New-domain reputation](#new-domain-reputation-expect-some-spam-folder-landings). Mark test mail “Not spam”, reply to it, and ramp up gradually.

### I changed `MAIL_DOMAIN`, but routing still uses the old domain

`MAIL_DOMAIN` is only a label/configuration value for the UI and health endpoint. Actual delivery is controlled by the Email Routing rules on each Cloudflare zone.

## 🗂️ Project structure

```text
.
├── public/                 # Static web inbox
│   ├── index.html
│   ├── app.js
│   ├── styles.css
│   └── banner.webp         # Optional personal banner (1600x400), not included
├── src/index.js            # Worker fetch() API + email() handler
├── migrations/             # D1 schema (inbox + optional sent mail)
├── scripts/
│   ├── inbox.mjs           # CLI client
│   └── bootstrap-admin.mjs # Optional admin-token bootstrap
├── test/                   # Node test suite with a fake D1
├── docs/                   # Synthetic README previews
├── wrangler.toml           # Deploy-button / Wrangler configuration
└── .dev.vars.example       # Secret names for deploy prompts/local dev
```

## 🤝 Contributing

Issues and pull requests are welcome. Please run `npm run check` and never include real access codes, tokens, email contents, live database IDs, or personal domains in issues, tests, or commits. See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

## 📄 License

MIT © AtuyNee. See [LICENSE](LICENSE).
