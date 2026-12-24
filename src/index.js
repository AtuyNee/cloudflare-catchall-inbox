import PostalMime from 'postal-mime';

const SCOPES = new Set(['admin', 'read', 'delete', 'send']);
const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
});
const err = (status, code, message) => json({ error: { code, message } }, status);
const nowIso = () => new Date().toISOString();
const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function sha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function randomToken() {
  const id = b64url(crypto.getRandomValues(new Uint8Array(9)));
  const secret = b64url(crypto.getRandomValues(new Uint8Array(32)));
  return { id, token: `inbox_${id}.${secret}` };
}
export function parseJsonArray(value, fallback = []) {
  try { const v = JSON.parse(value); return Array.isArray(v) ? v : fallback; } catch { return fallback; }
}
export function aliasAllowed(patterns, receiver) {
  const email = String(receiver || '').toLowerCase();
  const local = email.split('@')[0];
  return patterns.some(raw => {
    const p = String(raw).trim().toLowerCase();
    if (!p) return false;
    if (p === '*') return true;
    if (p === '*@*') return true;
    if (p.startsWith('*@')) return email.endsWith(p.slice(1));
    if (p.endsWith('@*')) return local === p.slice(0, -2);
    if (p.includes('@')) return email === p;
    if (p.endsWith('*')) return local.startsWith(p.slice(0, -1));
    return local === p;
  });
}
function hasScope(auth, scope) { return auth.scopes.includes('admin') || auth.scopes.includes(scope); }
function publicToken(row) {
  return {
    id: row.id, name: row.name, scopes: Array.isArray(row.scopes) ? row.scopes : parseJsonArray(row.scopes),
    alias_patterns: Array.isArray(row.alias_patterns) ? row.alias_patterns : parseJsonArray(row.alias_patterns, ['*']),
    expires_at: row.expires_at, revoked_at: row.revoked_at,
    last_used_at: row.last_used_at, created_at: row.created_at, created_by: row.created_by,
  };
}
async function audit(env, request, auth, action, targetType = null, targetId = null, detail = {}) {
  try {
    await env.DB.prepare(`INSERT INTO audit_log
      (id, actor_token_id, actor_name, action, target_type, target_id, detail_json, ip, user_agent)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(crypto.randomUUID(), auth?.id || null, auth?.name || null, action, targetType, targetId,
        JSON.stringify(detail), request?.headers.get('cf-connecting-ip') || null,
        request?.headers.get('user-agent')?.slice(0, 300) || null).run();
  } catch (e) { console.error('audit failed', e); }
}
async function authenticate(request, env) {
  const authz = request.headers.get('authorization') || '';
  const token = authz.toLowerCase().startsWith('bearer ') ? authz.slice(7).trim() : (request.headers.get('x-access-code') || request.headers.get('x-api-key'));
  if (!token) return null;
  // Primary flexible path: one shared access code, stored as a Worker secret.
  // Scoped per-person/AI tokens below remain available as an optional stricter path.
  if (env.ACCESS_CODE && token === env.ACCESS_CODE) {
    const scopes = String(env.ACCESS_CODE_SCOPES || 'read,delete,admin').split(',').map(x => x.trim()).filter(Boolean);
    return { id: 'shared-access-code', name: 'Shared access code', scopes, alias_patterns: ['*'], expires_at: null, revoked_at: null, last_used_at: null, created_at: null, created_by: 'owner' };
  }
  const hash = await sha256Hex(token);
  const row = await env.DB.prepare('SELECT * FROM api_tokens WHERE token_hash = ?').bind(hash).first();
  if (!row || row.revoked_at) return null;
  if (row.expires_at && Date.parse(row.expires_at) <= Date.now()) return null;
  const auth = { ...row, scopes: parseJsonArray(row.scopes), alias_patterns: parseJsonArray(row.alias_patterns, ['*']) };
  // Throttle last-used writes; failure must not break reads.
  if (!row.last_used_at || Date.now() - Date.parse(row.last_used_at) > 60_000) {
    env.DB.prepare('UPDATE api_tokens SET last_used_at = ? WHERE id = ?').bind(nowIso(), row.id).run().catch(() => {});
  }
  return auth;
}

// Small per-isolate limiter. Cloudflare rate-limit rules can be added at the edge.
const buckets = new Map();
function rateLimited(request, auth) {
  const key = auth?.id || request.headers.get('cf-connecting-ip') || 'unknown';
  const minute = Math.floor(Date.now() / 60_000);
  const bucketKey = `${key}:${minute}`;
  const count = (buckets.get(bucketKey) || 0) + 1;
  buckets.set(bucketKey, count);
  if (buckets.size > 5000) buckets.clear();
  return count > 300;
}

function emailFilters(url, auth) {
  const where = [], binds = [];
  const q = url.searchParams.get('q')?.trim();
  const receiver = url.searchParams.get('receiver')?.trim().toLowerCase();
  const sender = url.searchParams.get('sender')?.trim().toLowerCase();
  const since = url.searchParams.get('since');
  const before = url.searchParams.get('before');
  if (q) {
    where.push('(lower(subject) LIKE ? OR lower(sender) LIKE ? OR lower(receiver) LIKE ? OR lower(body_text) LIKE ?)');
    const like = `%${q.toLowerCase().replace(/[%_]/g, '\\$&')}%`;
    binds.push(like, like, like, like);
  }
  if (receiver) { where.push('receiver = ?'); binds.push(receiver); }
  if (sender) { where.push('lower(sender) LIKE ?'); binds.push(`%${sender}%`); }
  if (since) { where.push('received_at >= ?'); binds.push(since); }
  if (before) { where.push('received_at < ?'); binds.push(before); }
  return { where, binds };
}
function filterAllowed(rows, auth) { return rows.filter(r => aliasAllowed(auth.alias_patterns, r.receiver)); }
async function listEmails(request, env, auth) {
  const url = new URL(request.url);
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 50)));
  const { where, binds } = emailFilters(url, auth);
  // Fetch extra rows because alias restrictions are applied after SQL.
  const sql = `SELECT id, message_id, receiver, sender, sender_name, subject,
    substr(body_text, 1, 500) AS preview, body_html IS NOT NULL AS has_html,
    raw_size, received_at FROM emails
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY received_at DESC LIMIT ?`;
  const { results } = await env.DB.prepare(sql).bind(...binds, Math.min(500, limit * 5)).all();
  const allowed = filterAllowed(results, auth).slice(0, limit);
  return json({ emails: allowed, count: allowed.length, limit });
}
export function extractAddress(value) {
  const m = String(value || '').match(/[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+/);
  return m ? m[0].toLowerCase() : null;
}
// Address to reply to: the Reply-To header when present, otherwise the
// From header (stored as sender). The envelope MAIL FROM is often a
// provider bounce address (e.g. ...@rsend.<domain>) and must never
// become the reply destination.
export function replyAddressFor(row) {
  let headers = {};
  try { headers = JSON.parse(row.headers_json || '{}'); } catch { headers = {}; }
  return extractAddress(headers['reply-to']) || row.sender || null;
}
async function getEmail(env, auth, id, includeBody = true) {
  const row = await env.DB.prepare('SELECT * FROM emails WHERE id = ?').bind(id).first();
  if (!row || !aliasAllowed(auth.alias_patterns, row.receiver)) return null;
  const { results: attachments } = await env.DB.prepare(
    'SELECT id, filename, mime_type, size, disposition, content_id, r2_key IS NOT NULL AS stored FROM attachments WHERE email_id = ?'
  ).bind(id).all();
  const out = { ...row, headers: JSON.parse(row.headers_json || '{}'), attachments, reply_to: replyAddressFor(row) };
  delete out.headers_json;
  if (!includeBody) { delete out.body_text; delete out.body_html; }
  return out;
}
async function waitEmail(request, env, auth) {
  const url = new URL(request.url);
  const timeout = Math.min(25, Math.max(1, Number(url.searchParams.get('timeout') || 20)));
  const deadline = Date.now() + timeout * 1000;
  const since = url.searchParams.get('since') || new Date(Date.now() - 60_000).toISOString();
  url.searchParams.set('since', since);
  url.searchParams.set('limit', '20');
  while (Date.now() <= deadline) {
    const { where, binds } = emailFilters(url, auth);
    const { results } = await env.DB.prepare(
      `SELECT * FROM emails WHERE ${where.join(' AND ')} ORDER BY received_at DESC LIMIT 100`
    ).bind(...binds).all();
    const found = filterAllowed(results, auth)[0];
    if (found) return json({ email: await getEmail(env, auth, found.id), timed_out: false });
    if (Date.now() + 1000 > deadline) break;
    await sleep(1000);
  }
  return json({ email: null, timed_out: true });
}
function validateTokenInput(body) {
  const name = String(body.name || '').trim();
  const scopes = [...new Set(Array.isArray(body.scopes) ? body.scopes : ['read'])];
  const aliasPatterns = Array.isArray(body.alias_patterns) && body.alias_patterns.length ? body.alias_patterns.map(String) : ['*'];
  if (!name || name.length > 100) throw new Error('name is required, maximum 100 characters');
  if (!scopes.length || scopes.some(s => !SCOPES.has(s))) throw new Error('scopes must be a subset of admin/read/delete/send');
  if (aliasPatterns.length > 50 || aliasPatterns.some(p => p.length > 254)) throw new Error('invalid alias_patterns');
  let expiresAt = null;
  if (body.expires_in_days != null) {
    const days = Number(body.expires_in_days);
    if (!Number.isFinite(days) || days <= 0 || days > 3650) throw new Error('invalid expires_in_days');
    expiresAt = new Date(Date.now() + days * 86400_000).toISOString();
  } else if (body.expires_at) {
    if (Number.isNaN(Date.parse(body.expires_at))) throw new Error('invalid expires_at');
    expiresAt = new Date(body.expires_at).toISOString();
  }
  return { name, scopes, aliasPatterns, expiresAt };
}
async function tokenRoutes(request, env, auth, pathname) {
  if (!hasScope(auth, 'admin')) return err(403, 'forbidden', 'Admin scope required');
  if (pathname === '/api/tokens' && request.method === 'GET') {
    const { results } = await env.DB.prepare('SELECT * FROM api_tokens ORDER BY created_at DESC').all();
    return json({ tokens: results.map(publicToken) });
  }
  if (pathname === '/api/tokens' && request.method === 'POST') {
    let input;
    try { input = validateTokenInput(await request.json()); } catch (e) { return err(400, 'bad_request', e.message); }
    const { id, token } = randomToken();
    await env.DB.prepare(`INSERT INTO api_tokens
      (id, name, token_hash, scopes, alias_patterns, expires_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .bind(id, input.name, await sha256Hex(token), JSON.stringify(input.scopes),
        JSON.stringify(input.aliasPatterns), input.expiresAt, auth.id).run();
    await audit(env, request, auth, 'token.create', 'token', id, { name: input.name, scopes: input.scopes });
    return json({ token, warning: 'Save it now; the token is shown only once.', metadata: {
      id, name: input.name, scopes: input.scopes, alias_patterns: input.aliasPatterns, expires_at: input.expiresAt,
    } }, 201);
  }
  const match = pathname.match(/^\/api\/tokens\/([^/]+)$/);
  if (match && request.method === 'DELETE') {
    const id = decodeURIComponent(match[1]);
    if (id === auth.id) return err(400, 'bad_request', 'The active token cannot revoke itself');
    const result = await env.DB.prepare('UPDATE api_tokens SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL')
      .bind(nowIso(), id).run();
    await audit(env, request, auth, 'token.revoke', 'token', id);
    return json({ ok: true, changed: result.meta?.changes ?? null });
  }
  return err(404, 'not_found', 'Token endpoint not found');
}
/* ---------- sending email (optional, multi-provider) ----------
   The provider is chosen with the MAIL_SEND_PROVIDER variable (default
   'resend') and its API key is installed by the owner as the generic
   Worker secret MAIL_SEND_API_KEY, so the secret name is not tied to one
   service. The legacy name RESEND_API_KEY is still accepted as a
   fallback for the resend provider only. Without a key, the send
   endpoint answers 503 send_not_configured and the UI hides every send
   button. The sent_emails table is created idempotently by the Worker
   itself (migration 0002 is included for template/local use), so
   deploys do not depend on separate D1 access. Add new providers as
   adapters without changing the secret name or the UI. */
const SEND_PROVIDERS = new Set(['resend']);
function sendConfig(env) {
  const provider = String(env.MAIL_SEND_PROVIDER || 'resend').trim().toLowerCase();
  const apiKey = env.MAIL_SEND_API_KEY
    || (provider === 'resend' ? env.RESEND_API_KEY : null)
    || null;
  return {
    provider,
    apiKey,
    supported: SEND_PROVIDERS.has(provider),
    configured: SEND_PROVIDERS.has(provider) && Boolean(apiKey),
  };
}
const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const SEND_LIMIT_HOUR = 20;
const SEND_LIMIT_DAY = 90; // di bawah kuota Resend Free 100/hari
const sentTableReady = new WeakSet();
async function ensureSentTable(env) {
  if (sentTableReady.has(env.DB)) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS sent_emails (
    id TEXT PRIMARY KEY,
    provider TEXT NOT NULL DEFAULT 'resend',
    provider_id TEXT,
    from_addr TEXT NOT NULL,
    to_addrs TEXT NOT NULL DEFAULT '[]',
    subject TEXT NOT NULL DEFAULT '(No subject)',
    body_text TEXT NOT NULL DEFAULT '',
    in_reply_to TEXT,
    refs TEXT,
    token_id TEXT,
    token_name TEXT,
    status TEXT NOT NULL DEFAULT 'sent',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  )`).run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_sent_created ON sent_emails(created_at DESC)').run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_sent_token ON sent_emails(token_id, created_at DESC)').run();
  sentTableReady.add(env.DB);
}
function publicSent(row, includeBody = true) {
  const out = { ...row, to_addrs: parseJsonArray(row.to_addrs) };
  if (!includeBody) { out.preview = String(row.body_text || '').slice(0, 500); delete out.body_text; }
  return out;
}
async function sendEmail(request, env, auth) {
  if (!hasScope(auth, 'send')) return err(403, 'forbidden', 'Send scope required to send email');
  const sendCfg = sendConfig(env);
  if (!sendCfg.supported) {
    return err(503, 'send_provider_unsupported', `Send provider "${sendCfg.provider}" is not supported yet; set MAIL_SEND_PROVIDER to an available provider`);
  }
  if (!sendCfg.apiKey) {
    return err(503, 'send_not_configured', 'Sending is not enabled: the MAIL_SEND_API_KEY secret is not installed on the Worker');
  }
  let body;
  try { body = await request.json(); } catch { return err(400, 'bad_request', 'Body must be JSON'); }
  if (!body || typeof body !== 'object') return err(400, 'bad_request', 'Body must be a JSON object');

  // Reply: load the original email for defaults + threading headers.
  let original = null;
  if (body.in_reply_to_email_id) {
    original = await env.DB.prepare('SELECT * FROM emails WHERE id = ?')
      .bind(String(body.in_reply_to_email_id)).first();
    if (!original || !aliasAllowed(auth.alias_patterns, original.receiver)) {
      return err(404, 'not_found', 'Original email to reply to was not found');
    }
  }

  const mailDomain = String(env.MAIL_DOMAIN || '').toLowerCase();
  let from = String(body.from || body.from_alias || '').trim().toLowerCase();
  if (!from && original) from = String(original.receiver || '').toLowerCase();
  if (from && !from.includes('@')) from = `${from}@${mailDomain}`;
  if (!EMAIL_RE.test(from)) return err(400, 'bad_request', 'Invalid sender address (from/from_alias)');
  if (mailDomain && !from.endsWith(`@${mailDomain}`)) {
    return err(400, 'bad_request', `Sender must be an @${mailDomain} address`);
  }
  if (!aliasAllowed(auth.alias_patterns, from)) {
    return err(403, 'forbidden', 'Sender alias is outside this token\'s alias_patterns');
  }

  let toRaw = body.to;
  if ((toRaw == null || toRaw === '') && original) toRaw = replyAddressFor(original);
  const to = (Array.isArray(toRaw) ? toRaw : String(toRaw || '').split(/[,;]/))
    .map(s => String(s).trim().toLowerCase()).filter(Boolean);
  if (!to.length) return err(400, 'bad_request', 'Recipient (to) is required');
  if (to.length > 5) return err(400, 'bad_request', 'Maximum 5 recipients');
  if (to.some(addr => !EMAIL_RE.test(addr) || addr.length > 254)) {
    return err(400, 'bad_request', 'One of the recipient addresses is invalid');
  }

  let subject = String(body.subject ?? '').replace(/[\r\n]+/g, ' ').trim();
  if (!subject && original) {
    const origSubject = String(original.subject || '').trim();
    subject = /^re:/i.test(origSubject) ? origSubject : `Re: ${origSubject}`;
  }
  if (!subject) return err(400, 'bad_request', 'Subject is required');
  if (subject.length > 200) return err(400, 'bad_request', 'Subject is at most 200 characters');

  const text = String(body.text ?? '');
  if (!text.trim()) return err(400, 'bad_request', 'Email body (text) is required');
  if (text.length > 50_000) return err(400, 'bad_request', 'Email body is at most 50000 characters');

  await ensureSentTable(env);
  const hourAgo = new Date(Date.now() - 3600_000).toISOString();
  const dayAgo = new Date(Date.now() - 86400_000).toISOString();
  const countSince = async since => {
    const row = await env.DB.prepare(
      'SELECT COUNT(*) AS n FROM sent_emails WHERE token_id = ? AND created_at >= ?'
    ).bind(auth.id, since).first();
    return Number(row?.n || 0);
  };
  if (await countSince(hourAgo) >= SEND_LIMIT_HOUR) {
    return err(429, 'send_rate_limited', `Send limit of ${SEND_LIMIT_HOUR} emails/hour for this token reached`);
  }
  if (await countSince(dayAgo) >= SEND_LIMIT_DAY) {
    return err(429, 'send_rate_limited', `Send limit of ${SEND_LIMIT_DAY} emails/day for this token reached`);
  }

  const headers = {};
  const originalMessageId = original?.message_id || null;
  if (originalMessageId) {
    headers['In-Reply-To'] = originalMessageId;
    headers.References = originalMessageId;
  }
  const payload = { from, to, subject, text };
  if (Object.keys(headers).length) payload.headers = headers;

  let providerId = null;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${sendCfg.apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const detail = String(data.message || data.name || 'request rejected')
        .split(sendCfg.apiKey).join('[secret]').slice(0, 300);
      return err(502, 'provider_error', `Resend rejected the send (HTTP ${res.status}): ${detail}`);
    }
    providerId = data.id || null;
  } catch (e) {
    const timedOut = e?.name === 'TimeoutError' || e?.name === 'AbortError';
    return err(502, 'provider_unreachable', timedOut
      ? 'Resend did not answer within 15 seconds; the email was not sent'
      : 'Could not reach Resend; the email was not sent');
  }

  const sent = {
    id: crypto.randomUUID(), provider: sendCfg.provider, provider_id: providerId,
    from_addr: from, to_addrs: JSON.stringify(to), subject, body_text: text,
    in_reply_to: originalMessageId, refs: originalMessageId,
    token_id: auth.id, token_name: auth.name, status: 'sent', created_at: nowIso(),
  };
  let stored = true;
  try {
    await env.DB.prepare(`INSERT INTO sent_emails
      (id, provider, provider_id, from_addr, to_addrs, subject, body_text, in_reply_to, refs, token_id, token_name, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(sent.id, sent.provider, sent.provider_id, sent.from_addr, sent.to_addrs, sent.subject,
        sent.body_text, sent.in_reply_to, sent.refs, sent.token_id, sent.token_name, sent.status,
        sent.created_at).run();
  } catch (e) {
    stored = false;
    console.error('sent_emails insert failed after provider accepted', e);
  }
  await audit(env, request, auth, 'email.send', 'sent_email', sent.id,
    { from, to, subject, provider_id: providerId, stored });
  return json({ ok: true, stored, sent: publicSent(sent) }, 201);
}
async function listSent(request, env, auth) {
  await ensureSentTable(env);
  const url = new URL(request.url);
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 50)));
  const q = url.searchParams.get('q')?.trim().toLowerCase();
  const where = [], binds = [];
  if (q) {
    where.push('(lower(subject) LIKE ? OR lower(from_addr) LIKE ? OR lower(to_addrs) LIKE ? OR lower(body_text) LIKE ?)');
    const like = `%${q.replace(/[%_]/g, '\\$&')}%`;
    binds.push(like, like, like, like);
  }
  const { results } = await env.DB.prepare(
    `SELECT * FROM sent_emails ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY created_at DESC LIMIT ?`
  ).bind(...binds, Math.min(500, limit * 5)).all();
  const allowed = results.filter(r => aliasAllowed(auth.alias_patterns, r.from_addr)).slice(0, limit);
  return json({ sent: allowed.map(r => publicSent(r, false)), count: allowed.length, limit });
}
async function getSent(env, auth, id) {
  await ensureSentTable(env);
  const row = await env.DB.prepare('SELECT * FROM sent_emails WHERE id = ?').bind(id).first();
  if (!row || !aliasAllowed(auth.alias_patterns, row.from_addr)) return null;
  return publicSent(row);
}

const openApi = {
  openapi: '3.1.0',
  info: { title: 'Catch-all Inbox API', version: '1.1.0' },
  servers: [{ url: '/' }],
  components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } } },
  security: [{ bearer: [] }],
  paths: {
    '/api/health': { get: { summary: 'Health check', security: [], responses: { 200: { description: 'OK' } } } },
    '/api/me': { get: { summary: 'Token identity, scopes, and send configuration', responses: { 200: { description: 'OK' } } } },
    '/api/emails': { get: { summary: 'List/search email', parameters: [
      { name: 'q', in: 'query', schema: { type: 'string' } },
      { name: 'receiver', in: 'query', schema: { type: 'string' } },
      { name: 'sender', in: 'query', schema: { type: 'string' } },
      { name: 'since', in: 'query', schema: { type: 'string', format: 'date-time' } },
      { name: 'limit', in: 'query', schema: { type: 'integer', maximum: 100 } },
    ], responses: { 200: { description: 'OK' } } } },
    '/api/emails/wait': { get: { summary: 'Wait for a matching email (long poll, max 25 seconds)', responses: { 200: { description: 'OK' } } } },
    '/api/emails/{id}': {
      get: { summary: 'Detail email', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'OK' } } },
      delete: { summary: 'Delete email (delete/admin scope)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'OK' } } },
    },
    '/api/tokens': {
      get: { summary: 'List token metadata (admin)', responses: { 200: { description: 'OK' } } },
      post: { summary: 'Create token (admin)', responses: { 201: { description: 'Token shown once' } } },
    },
    '/api/tokens/{id}': { delete: { summary: 'Revoke token (admin)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'OK' } } } },
    '/api/audit': { get: { summary: 'Audit log (admin)', responses: { 200: { description: 'OK' } } } },
    '/api/send': { post: { summary: 'Send email via the configured provider (send scope; 503 when the MAIL_SEND_API_KEY secret is not installed)', responses: { 201: { description: 'Sent and stored in the Sent folder' }, 403: { description: 'No send scope / alias outside pattern' }, 429: { description: 'Limit of 20/hour or 90/day per token' }, 503: { description: 'send_not_configured' } } } },
    '/api/sent': { get: { summary: 'List sent email (read/send scope)', responses: { 200: { description: 'OK' } } } },
    '/api/sent/{id}': { get: { summary: 'Sent email detail', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'OK' } } } },
  },
};


// Banner personal pemilik, disimpan di D1 supaya bisa diganti dari menu admin
// tanpa menyentuh kode atau deploy ulang. Berkas statis public/banner.webp
// tetap didukung sebagai cadangan bila baris settings kosong.
const BANNER_MAX_BYTES = 512 * 1024;
async function serveBanner(env) {
  try {
    const row = await env.DB.prepare("SELECT value, mime_type FROM settings WHERE key = 'banner'").first();
    if (row?.value) {
      const bytes = Uint8Array.from(atob(row.value), c => c.charCodeAt(0));
      return new Response(bytes, { headers: {
        'content-type': row.mime_type || 'image/webp',
        'cache-control': 'public, max-age=300',
        'x-content-type-options': 'nosniff',
      }});
    }
  } catch { /* tabel settings belum ada di instans lama: jatuh ke aset statis */ }
  return null;
}
async function setBanner(request, env, auth) {
  if (!hasScope(auth, 'admin')) return err(403, 'forbidden', 'Admin scope required');
  if (request.method === 'DELETE') {
    await env.DB.prepare("DELETE FROM settings WHERE key = 'banner'").run();
    await audit(env, request, auth, 'banner.delete', 'settings', 'banner');
    return json({ ok: true });
  }
  const body = await request.json().catch(() => null);
  const mime = String(body?.mime_type || '');
  const data = String(body?.data_base64 || '');
  if (!/^image\/(webp|png|jpeg)$/.test(mime)) return err(400, 'bad_mime', 'Banner must be WebP, PNG, or JPEG');
  if (!data || data.length > Math.ceil(BANNER_MAX_BYTES * 4 / 3) + 4) return err(413, 'too_large', 'Banner must be at most 512 KB; compress it to WebP 1600x400 first');
  let bytes;
  try { bytes = atob(data); } catch { return err(400, 'bad_base64', 'data_base64 is not valid base64'); }
  if (bytes.length > BANNER_MAX_BYTES) return err(413, 'too_large', 'Banner must be at most 512 KB');
  await env.DB.prepare(`INSERT INTO settings (key, value, mime_type, updated_at) VALUES ('banner', ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, mime_type = excluded.mime_type, updated_at = excluded.updated_at`)
    .bind(data, mime).run();
  await audit(env, request, auth, 'banner.set', 'settings', 'banner', { mime_type: mime, bytes: bytes.length });
  return json({ ok: true, bytes: bytes.length });
}

async function api(request, env) {
  const url = new URL(request.url);
  if (url.pathname === '/api/health') return json({ ok: true, service: 'cloudflare-catchall-inbox', mail_domain: env.MAIL_DOMAIN || 'example.com', time: nowIso() });
  if (url.pathname === '/api/openapi.json') return json(openApi);
  const auth = await authenticate(request, env);
  if (!auth) return err(401, 'unauthorized', 'Token is invalid, expired, or revoked');
  if (rateLimited(request, auth)) return err(429, 'rate_limited', 'Too many requests');
  if (url.pathname === '/api/me') {
    const sendCfg = sendConfig(env);
    return json({
      token: publicToken(auth),
      send_configured: sendCfg.configured,
      send_provider: sendCfg.provider,
      can_send: sendCfg.configured && hasScope(auth, 'send'),
      mail_domain: env.MAIL_DOMAIN || null,
    });
  }
  if (url.pathname === '/api/send' && request.method === 'POST') return sendEmail(request, env, auth);
  if (url.pathname === '/api/banner' && (request.method === 'POST' || request.method === 'DELETE')) return setBanner(request, env, auth);
  if (url.pathname === '/api/sent' && request.method === 'GET') {
    if (!hasScope(auth, 'read') && !hasScope(auth, 'send')) return err(403, 'forbidden', 'Read or send scope required');
    return listSent(request, env, auth);
  }
  const sentMatch = url.pathname.match(/^\/api\/sent\/([^/]+)$/);
  if (sentMatch && request.method === 'GET') {
    if (!hasScope(auth, 'read') && !hasScope(auth, 'send')) return err(403, 'forbidden', 'Read or send scope required');
    const sent = await getSent(env, auth, decodeURIComponent(sentMatch[1]));
    return sent ? json({ sent }) : err(404, 'not_found', 'Sent email not found');
  }
  if (url.pathname.startsWith('/api/tokens')) return tokenRoutes(request, env, auth, url.pathname);
  if (url.pathname === '/api/audit' && request.method === 'GET') {
    if (!hasScope(auth, 'admin')) return err(403, 'forbidden', 'Admin scope required');
    const limit = Math.min(200, Math.max(1, Number(url.searchParams.get('limit') || 100)));
    const { results } = await env.DB.prepare('SELECT * FROM audit_log ORDER BY created_at DESC LIMIT ?').bind(limit).all();
    return json({ audit: results });
  }
  if (url.pathname === '/api/emails' && request.method === 'GET') {
    if (!hasScope(auth, 'read')) return err(403, 'forbidden', 'Read scope required');
    return listEmails(request, env, auth);
  }
  if (url.pathname === '/api/emails/wait' && request.method === 'GET') {
    if (!hasScope(auth, 'read')) return err(403, 'forbidden', 'Read scope required');
    return waitEmail(request, env, auth);
  }
  const attachmentMatch = url.pathname.match(/^\/api\/attachments\/([^/]+)\/download$/);
  if (attachmentMatch && request.method === 'GET') {
    if (!hasScope(auth, 'read')) return err(403, 'forbidden', 'Read scope required');
    const row = await env.DB.prepare(`SELECT a.*, e.receiver FROM attachments a
      JOIN emails e ON e.id = a.email_id WHERE a.id = ?`).bind(decodeURIComponent(attachmentMatch[1])).first();
    if (!row || !aliasAllowed(auth.alias_patterns, row.receiver)) return err(404, 'not_found', 'Attachment not found');
    if (!row.r2_key || !env.ATTACHMENTS) return err(404, 'not_stored', 'Attachment contents are not stored; enable R2 to store them');
    const object = await env.ATTACHMENTS.get(row.r2_key);
    if (!object) return err(404, 'not_found', 'Attachment object not found');
    await audit(env, request, auth, 'attachment.download', 'attachment', row.id);
    return new Response(object.body, { headers: {
      'content-type': row.mime_type || 'application/octet-stream',
      'content-disposition': `attachment; filename="${String(row.filename || 'attachment').replace(/["\r\n]/g, '_')}"`,
      'cache-control': 'no-store', 'x-content-type-options': 'nosniff',
    }});
  }
  const emailMatch = url.pathname.match(/^\/api\/emails\/([^/]+)$/);
  if (emailMatch && request.method === 'GET') {
    if (!hasScope(auth, 'read')) return err(403, 'forbidden', 'Read scope required');
    const email = await getEmail(env, auth, decodeURIComponent(emailMatch[1]));
    return email ? json({ email }) : err(404, 'not_found', 'Email not found');
  }
  if (emailMatch && request.method === 'DELETE') {
    if (!hasScope(auth, 'delete')) return err(403, 'forbidden', 'Delete scope required');
    const id = decodeURIComponent(emailMatch[1]);
    const email = await getEmail(env, auth, id, false);
    if (!email) return err(404, 'not_found', 'Email not found');
    if (env.ATTACHMENTS) {
      for (const a of email.attachments) {
        const row = await env.DB.prepare('SELECT r2_key FROM attachments WHERE id = ?').bind(a.id).first();
        if (row?.r2_key) await env.ATTACHMENTS.delete(row.r2_key);
      }
    }
    await env.DB.prepare('DELETE FROM attachments WHERE email_id = ?').bind(id).run();
    await env.DB.prepare('DELETE FROM emails WHERE id = ?').bind(id).run();
    await audit(env, request, auth, 'email.delete', 'email', id, { receiver: email.receiver });
    return json({ ok: true });
  }
  return err(404, 'not_found', 'Endpoint not found');
}

function stripHtml(html) {
  return String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}
export async function handleEmail(message, env) {
  const maxBytes = Number(env.MAX_EMAIL_BYTES || 10 * 1024 * 1024);
  const raw = await new Response(message.raw).arrayBuffer();
  if (raw.byteLength > maxBytes) {
    message.setReject('Message too large');
    return;
  }
  const parsed = await PostalMime.parse(raw);
  const receiver = String(message.to || '').toLowerCase();
  const sender = String(parsed.from?.address || message.from || '').toLowerCase();
  const id = crypto.randomUUID();
  const headers = {};
  for (const name of ['message-id', 'date', 'from', 'reply-to', 'authentication-results', 'dkim-signature', 'spf', 'x-mailer']) {
    const value = message.headers?.get?.(name);
    if (value) headers[name] = value.slice(0, name === 'dkim-signature' ? 200 : 2000);
  }
  if (message.from) headers['envelope-from'] = String(message.from).toLowerCase();
  await env.DB.prepare(`INSERT INTO emails
    (id, message_id, receiver, receiver_local, sender, sender_name, subject, body_text, body_html, headers_json, raw_size)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(id, parsed.messageId || headers['message-id'] || null, receiver, receiver.split('@')[0], sender,
      parsed.from?.name || null, parsed.subject || '(No subject)',
      parsed.text || stripHtml(parsed.html), parsed.html || null, JSON.stringify(headers), raw.byteLength).run();

  for (const attachment of parsed.attachments || []) {
    const attachmentId = crypto.randomUUID();
    const content = attachment.content instanceof ArrayBuffer ? attachment.content : new Uint8Array(attachment.content || []).buffer;
    let r2Key = null;
    if (env.ATTACHMENTS && content.byteLength) {
      r2Key = `${id}/${attachmentId}`;
      await env.ATTACHMENTS.put(r2Key, content, {
        httpMetadata: { contentType: attachment.mimeType || 'application/octet-stream' },
      });
    }
    await env.DB.prepare(`INSERT INTO attachments
      (id, email_id, filename, mime_type, size, disposition, content_id, r2_key)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(attachmentId, id, attachment.filename || null, attachment.mimeType || null,
        content.byteLength, attachment.disposition || null, attachment.contentId || null, r2Key).run();
  }
  if (env.FORWARD_COPY_TO && typeof message.forward === 'function') {
    try { await message.forward(env.FORWARD_COPY_TO); }
    catch (e) { console.error('forward copy failed', e); }
  }
  const retentionDays = Number(env.RETENTION_DAYS || 90);
  if (retentionDays > 0) {
    const cutoff = new Date(Date.now() - retentionDays * 86400_000).toISOString();
    await env.DB.prepare('DELETE FROM attachments WHERE email_id IN (SELECT id FROM emails WHERE received_at < ?)').bind(cutoff).run();
    await env.DB.prepare('DELETE FROM emails WHERE received_at < ?').bind(cutoff).run();
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/banner.webp' || url.pathname === '/banner.png' || url.pathname === '/banner.jpg') {
      const banner = await serveBanner(env).catch(() => null);
      if (banner) return banner;
    }
    if (url.pathname.startsWith('/api/')) {
      try { return await api(request, env); }
      catch (e) { console.error(e); return err(500, 'internal_error', 'Internal server error'); }
    }
    const response = await env.ASSETS.fetch(request);
    const headers = new Headers(response.headers);
    // The email HTML srcdoc iframe inherits this page CSP: img-src https/http and
    // style-src 'unsafe-inline' let email images and inline styles render (images
    // are shown by default; the UI offers a hide-images toggle). Scripts stay
    // locked to 'self' and the iframe is sandboxed without allow-scripts.
    headers.set('content-security-policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https: http:; connect-src 'self'; frame-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'");
    headers.set('x-content-type-options', 'nosniff');
    headers.set('referrer-policy', 'no-referrer');
    headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');
    return new Response(response.body, { status: response.status, headers });
  },
  async email(message, env) { await handleEmail(message, env); },
};
