const $ = s => document.querySelector(s);
const state = { token: sessionStorage.getItem('inbox-token') || '', me: null, emails: [], current: null, timer: null };
function toast(message) { const el = $('#toast'); el.textContent = message; el.classList.remove('hidden'); setTimeout(() => el.classList.add('hidden'), 3000); }
async function api(path, options = {}) {
  const res = await fetch(path, { ...options, headers: { authorization: `Bearer ${state.token}`, 'content-type': 'application/json', ...(options.headers || {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error?.message || `HTTP ${res.status}`);
  return data;
}
function fmtDate(value) { return value ? new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'; }
function el(tag, text, className) { const n = document.createElement(tag); if (text != null) n.textContent = text; if (className) n.className = className; return n; }
async function login(token) {
  state.token = token;
  const data = await api('/api/me');
  state.me = data.token;
  sessionStorage.setItem('inbox-token', token);
  $('#login-view').classList.add('hidden'); $('#app-view').classList.remove('hidden'); $('#logout').classList.remove('hidden');
  $('#admin-view').classList.toggle('hidden', !state.me.scopes.includes('admin'));
  await loadEmails();
  if (state.me.scopes.includes('admin')) await loadTokens();
}
async function loadEmails() {
  const params = new URLSearchParams({ limit: '100' });
  if ($('#search').value.trim()) params.set('q', $('#search').value.trim());
  if ($('#receiver').value.trim()) params.set('receiver', $('#receiver').value.trim());
  $('#status').textContent = 'Loading…';
  const data = await api(`/api/emails?${params}`);
  state.emails = data.emails;
  $('#status').textContent = `${data.count} emails · token ${state.me.name} (${state.me.scopes.join(', ')})`;
  const list = $('#email-list'); list.replaceChildren();
  if (!data.emails.length) list.append(el('p', 'No matching emails.', 'muted'));
  for (const email of data.emails) {
    const button = el('button', null, 'email-row');
    button.append(el('strong', email.subject || '(No subject)'));
    button.append(el('div', `${email.sender} → ${email.receiver}`, 'meta'));
    button.append(el('div', fmtDate(email.received_at), 'meta'));
    button.append(el('div', email.preview || '', 'preview'));
    button.onclick = () => openEmail(email.id, button);
    list.append(button);
  }
}
function safeHtmlDocument(html, allowImages) {
  const imgSrc = allowImages ? "https: http: data:" : "data:";
  return `<!doctype html><html><head><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${imgSrc}; style-src 'unsafe-inline'; font-src data:; media-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'">
    <meta name="referrer" content="no-referrer">
    <style>body{font:15px/1.6 system-ui,sans-serif;color:#172033;margin:18px;overflow-wrap:anywhere}img,table{max-width:100%}img{height:auto}a{color:#2456d6}</style>
    </head><body>${html}</body></html>`;
}
async function openEmail(id, button) {
  document.querySelectorAll('.email-row').forEach(n => n.classList.remove('active')); button?.classList.add('active');
  const { email } = await api(`/api/emails/${encodeURIComponent(id)}`);
  state.current = email;
  const detail = $('#detail'); detail.replaceChildren();
  const head = el('div', null, 'detail-head'); head.append(el('h2', email.subject || '(No subject)'));
  detail.append(head);
  detail.append(el('p', `From: ${email.sender_name ? `${email.sender_name} <${email.sender}>` : email.sender}`, 'meta'));
  detail.append(el('p', `To: ${email.receiver} · ${fmtDate(email.received_at)}`, 'meta'));
  const actions = el('div', null, 'actions');
  const copy = el('button', 'Copy text'); copy.onclick = async () => { await navigator.clipboard.writeText(email.body_text || ''); toast('Email body copied'); };
  actions.append(copy);
  if (state.me.scopes.includes('admin') || state.me.scopes.includes('delete')) {
    const del = el('button', 'Delete', 'danger');
    del.onclick = async () => { if (confirm('Permanently delete this email?')) { await api(`/api/emails/${encodeURIComponent(id)}`, { method: 'DELETE' }); detail.replaceChildren(el('h2', 'Email deleted')); await loadEmails(); } };
    actions.append(del);
  }
  detail.append(actions);
  if (email.attachments?.length) {
    detail.append(el('h3', 'Attachments'));
    for (const a of email.attachments) {
      const p = el('p', `${a.filename || '(unnamed)'} · ${a.mime_type || 'unknown'} · ${a.size} byte${a.stored ? '' : ' · contents not stored'}`, 'meta');
      if (a.stored) {
        const b = el('button', 'Download', 'ghost');
        b.onclick = async () => {
          const res = await fetch(`/api/attachments/${encodeURIComponent(a.id)}/download`, { headers: { authorization: `Bearer ${state.token}` } });
          if (!res.ok) return toast('Download failed');
          const url = URL.createObjectURL(await res.blob()); const link = document.createElement('a');
          link.href = url; link.download = a.filename || 'attachment'; link.click(); URL.revokeObjectURL(url);
        };
        p.append(' ', b);
      }
      detail.append(p);
    }
  }
  if (email.body_html) {
    let allowImages = false;
    const toggle = el('button', 'Show external images', 'ghost');
    const frame = document.createElement('iframe');
    frame.className = 'email-frame'; frame.title = 'HTML email body';
    frame.setAttribute('sandbox', ''); frame.referrerPolicy = 'no-referrer';
    const render = () => { frame.srcdoc = safeHtmlDocument(email.body_html, allowImages); toggle.textContent = allowImages ? 'Block external images' : 'Show external images'; };
    toggle.onclick = () => { allowImages = !allowImages; render(); };
    detail.append(toggle, frame); render();
    const details = el('details'); details.append(el('summary', 'Text version'));
    const pre = el('pre', email.body_text || '', 'body'); details.append(pre); detail.append(details);
  } else {
    detail.append(el('pre', email.body_text || '(No message body)', 'body'));
  }
}
async function loadTokens() {
  const data = await api('/api/tokens'); const list = $('#token-list'); list.replaceChildren();
  for (const token of data.tokens) {
    const row = el('div', null, 'token-row');
    row.append(el('div', `${token.name} · ${token.scopes.join(', ')} · alias ${token.alias_patterns.join(', ')}${token.revoked_at ? ' · REVOKED' : ''}${token.expires_at ? ` · expires ${fmtDate(token.expires_at)}` : ''}`));
    if (!token.revoked_at && token.id !== state.me.id) {
      const revoke = el('button', 'Revoke', 'danger');
      revoke.onclick = async () => { if (confirm(`Revoke token ${token.name}?`)) { await api(`/api/tokens/${encodeURIComponent(token.id)}`, { method: 'DELETE' }); await loadTokens(); } };
      row.append(revoke);
    }
    list.append(row);
  }
}
$('#login-form').onsubmit = async e => {
  e.preventDefault(); $('#login-error').textContent = '';
  try { await login($('#token').value.trim()); } catch (err) { $('#login-error').textContent = err.message; }
};
$('#logout').onclick = () => { sessionStorage.removeItem('inbox-token'); location.reload(); };
$('#refresh').onclick = () => loadEmails().catch(e => toast(e.message));
let debounce; for (const id of ['#search', '#receiver']) $(id).oninput = () => { clearTimeout(debounce); debounce = setTimeout(() => loadEmails().catch(e => toast(e.message)), 350); };
$('#auto').onchange = e => { clearInterval(state.timer); if (e.target.checked) state.timer = setInterval(() => loadEmails().catch(() => {}), 15000); };
$('#token-form').onsubmit = async e => {
  e.preventDefault(); const form = new FormData(e.target);
  const aliases = String(form.get('aliases') || '*').split(',').map(s => s.trim()).filter(Boolean);
  const body = { name: form.get('name'), scopes: String(form.get('scopes')).split(','), alias_patterns: aliases };
  if (form.get('days')) body.expires_in_days = Number(form.get('days'));
  try {
    const data = await api('/api/tokens', { method: 'POST', body: JSON.stringify(body) });
    const box = $('#new-token'); box.textContent = `Token ${data.metadata.name} (shown only once):\n${data.token}`; box.classList.remove('hidden');
    e.target.reset(); await loadTokens();
  } catch (err) { toast(err.message); }
};
fetch('/api/health').then(r => r.json()).then(d => { if (d.mail_domain) $('#domain-label').textContent = d.mail_domain; }).catch(() => {});
if (state.token) login(state.token).catch(() => { sessionStorage.removeItem('inbox-token'); });
