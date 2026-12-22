const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const state = {
  token: localStorage.getItem('inbox-token') || sessionStorage.getItem('inbox-token') || '',
  me: null,
  emails: [],          // hasil terakhir dari server (maks 100)
  chip: { type: 'all', value: '' },
  currentId: null,
  current: null,
  knownIds: null,      // null = muatan pertama
  pushed: false,       // detail mobile masuk history?
  loading: false,
};
const AUTO_MS = 20000;

/* ---------- util ---------- */
const el = (tag, text, className) => {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  if (className) n.className = className;
  return n;
};
const button = (text, className, onClick) => {
  const b = el('button', text, className);
  b.type = 'button';
  if (onClick) b.onclick = onClick;
  return b;
};
let toastTimer;
function toast(message) {
  const t = $('#toast');
  t.textContent = message;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 3200);
}
async function copyText(text, done = 'Disalin') {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = el('textarea'); ta.value = text; document.body.append(ta);
    ta.select(); document.execCommand('copy'); ta.remove();
  }
  toast(done);
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const pad = n => String(n).padStart(2, '0');
function fmtTime(value) {
  if (!value) return '—';
  const d = new Date(value), now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
  if (sameDay) return `${pad(d.getHours())}.${pad(d.getMinutes())}`;
  if (d.toDateString() === yesterday.toDateString()) return 'Kemarin';
  const base = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return d.getFullYear() === now.getFullYear() ? base : `${base} ${String(d.getFullYear()).slice(2)}`;
}
function fmtFull(value) {
  if (!value) return '—';
  const d = new Date(value);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}.${pad(d.getMinutes())} WIB`;
}
function fmtSize(bytes) {
  if (bytes == null) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}
const clock = d => `${pad(d.getHours())}.${pad(d.getMinutes())}.${pad(d.getSeconds())}`;
const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/* Counter digit gaya moe-counter: tiap angka di kotaknya sendiri, nol depan diredam. */
function setDigits(node, n, width = 4) {
  const real = String(Math.max(0, n));
  const shown = real.padStart(width, '0');
  const lead = shown.length - real.length;
  node.replaceChildren(...[...shown].map((ch, i) => el('i', ch, i < lead ? 'z' : null)));
  node.setAttribute('aria-label', real);
}

/* Sapaan maskot: selalu dari data asli, bukan hiasan acak. */
function mascotSay(text) {
  const node = $('#mascot-say');
  if (node) node.textContent = text;
}

/* Nama pengirim yang manusiawi, bukan alamat bounce mentah. */
const KNOWN_SENDERS = { aws: 'AWS', github: 'GitHub', google: 'Google', cloudflare: 'Cloudflare', exabytes: 'Exabytes', gitlab: 'GitLab', microsoft: 'Microsoft', apple: 'Apple', amazon: 'Amazon', discord: 'Discord', telegram: 'Telegram', whatsapp: 'WhatsApp', instagram: 'Instagram', facebook: 'Facebook', rumahweb: 'Rumahweb', localhost: 'localhost.cc' };
function senderDisplay(email) {
  const name = (email.sender_name || '').replace(/^["']|["']$/g, '').trim();
  if (name && !name.includes('@')) return name;
  const addr = (email.sender || '').toLowerCase();
  const [local, host = ''] = addr.split('@');
  if (['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com'].includes(host)) return local || addr;
  let labels = host.split('.').filter(Boolean);
  if (labels.length >= 3 && labels.at(-1).length === 2 && ['co', 'com', 'net', 'org', 'ac', 'go', 'sch', 'or'].includes(labels.at(-2))) labels = labels.slice(0, -2);
  else labels = labels.slice(0, -1);
  const brand = labels.at(-1) || local || addr;
  return KNOWN_SENDERS[brand] || brand.charAt(0).toUpperCase() + brand.slice(1);
}
const aliasOf = receiver => (receiver || '').split('@')[0];

/* ---------- deteksi kode OTP ----------
   Hanya percaya angka yang dekat kata kunci kode/OTP/verifikasi,
   supaya nomor invoice & tahun tidak ikut tertonjolkan. */
function findCode(...texts) {
  for (const raw of texts) {
    if (!raw) continue;
    const text = String(raw).replace(/\s+/g, ' ');
    const patterns = [
      /(?:otp|kode(?:\s+(?:verifikasi|akses|masuk|login|keamanan))?|verification code|security code|one[- ]time (?:code|password|pin)|pin)\b[^\d]{0,42}?(\d{4,8})\b/i,
      /\b(\d{4,8})\b[^\d]{0,32}?(?:adalah kode|is your (?:otp|code|verification)|otp|kode verifikasi)/i,
      /(?:code|kode)\s*(?:is|:|=)\s*(\d{4,8})\b/i,
    ];
    for (const re of patterns) {
      const m = text.match(re);
      if (!m) continue;
      const code = m[1];
      if (code.length === 4 && /^(19|20)\d\d$/.test(code)) continue; // tahun
      return code;
    }
  }
  return null;
}
function findExpiry(text) {
  if (!text) return null;
  const m = String(text).match(/(?:expire[sd]?|valid|berlaku|kedaluwarsa)[^\d]{0,24}?(\d{1,3})\s*(minutes?|menit|hours?|jam)/i);
  if (!m) return null;
  const unit = /hour|jam/i.test(m[2]) ? 'jam' : 'menit';
  return `Berlaku sekitar ${m[1]} ${unit} sejak email masuk`;
}

/* ---------- status baca (lokal perangkat) ---------- */
const readIds = new Set(JSON.parse(localStorage.getItem('inbox-read') || '[]'));
function saveRead() {
  localStorage.setItem('inbox-read', JSON.stringify([...readIds].slice(-600)));
}

/* ---------- API ---------- */
async function api(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: { authorization: `Bearer ${state.token}`, 'content-type': 'application/json', ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error?.message || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

/* ---------- masuk / keluar ---------- */
function showLogin(message = '') {
  $('#app-view').classList.add('hidden');
  $('#topbar-actions').classList.add('hidden');
  $('#login-view').classList.remove('hidden');
  $('#login-error').textContent = message;
  document.body.classList.remove('detail-open', 'in-app');
}
async function login(token, remember) {
  state.token = token;
  const data = await api('/api/me');
  state.me = data.token;
  if (remember) { localStorage.setItem('inbox-token', token); sessionStorage.removeItem('inbox-token'); }
  else { sessionStorage.setItem('inbox-token', token); localStorage.removeItem('inbox-token'); }
  $('#login-view').classList.add('hidden');
  $('#app-view').classList.remove('hidden');
  $('#topbar-actions').classList.remove('hidden');
  document.body.classList.add('in-app');
  tickClock();
  $('#admin-view').classList.toggle('hidden', !state.me.scopes.includes('admin'));
  $('#me-name').textContent = state.me.name;
  $('#me-scopes').textContent = state.me.scopes.join(', ');
  await loadEmails();
  if (state.me.scopes.includes('admin')) loadTokens().catch(() => {});
}
function logout(message = '') {
  localStorage.removeItem('inbox-token');
  sessionStorage.removeItem('inbox-token');
  state.token = ''; state.me = null; state.emails = []; state.knownIds = null;
  showLogin(message);
}

/* ---------- daftar email ---------- */
function visibleEmails() {
  if (state.chip.type === 'otp') return state.emails.filter(e => findCode(e.subject, e.preview));
  if (state.chip.type === 'alias') return state.emails.filter(e => aliasOf(e.receiver) === state.chip.value);
  return state.emails;
}
function renderChips() {
  const nav = $('#chips');
  nav.replaceChildren();
  const otpCount = state.emails.filter(e => findCode(e.subject, e.preview)).length;
  const aliasCounts = new Map();
  for (const e of state.emails) aliasCounts.set(aliasOf(e.receiver), (aliasCounts.get(aliasOf(e.receiver)) || 0) + 1);
  const topAliases = [...aliasCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

  const make = (label, count, chip, extra = '') => {
    const b = button(null, `tab ${extra}`);
    b.append(document.createTextNode(label));
    if (count != null) b.append(el('span', `(${count})`, 'count'));
    const active = state.chip.type === chip.type && state.chip.value === chip.value;
    b.setAttribute('aria-pressed', String(active));
    b.onclick = () => {
      state.chip = chip; renderChips(); renderList();
      nav.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
    nav.append(b);
  };
  make('Semua', state.emails.length, { type: 'all', value: '' });
  if (otpCount) make('Kode OTP', otpCount, { type: 'otp', value: '' }, 'tab-otp');
  for (const [alias, count] of topAliases) make(alias, count, { type: 'alias', value: alias }, 'tab-alias');
  if (state.chip.type === 'alias' && !topAliases.some(([a]) => a === state.chip.value)) {
    make(state.chip.value, aliasCounts.get(state.chip.value) || 0, state.chip, 'tab-alias');
  }
}
function renderStats() {
  const emails = state.emails;
  const unread = emails.filter(e => !readIds.has(e.id));
  const otpCount = emails.filter(e => findCode(e.subject, e.preview)).length;
  const unreadOtp = unread.filter(e => findCode(e.subject, e.preview)).length;
  setDigits($('#st-total'), emails.length);
  setDigits($('#st-otp'), otpCount);
  setDigits($('#st-unread'), unread.length);
  setDigits($('#st-alias'), new Set(emails.map(e => aliasOf(e.receiver))).size);

  const filtered = $('#search').value.trim() || $('#receiver').value.trim();
  if (!emails.length) mascotSay(filtered ? 'Nggak ketemu yang cocok. Coba kata kunci lain, Mikan bantu cari lagi.' : 'Kotak masih kosong. Mikan tunggu surat pertamanya~');
  else if (unreadOtp) mascotSay(`Ada ${unread.length} surat baru, ${unreadOtp} berisi kode. Ketuk kodenya di daftar untuk langsung menyalin ♡`);
  else if (unread.length) mascotSay(`Ada ${unread.length} surat belum dibaca, nyaa.`);
  else if (!$('#auto').checked) mascotSay('Semua sudah dibaca. Muat ulang otomatis lagi mati, jadi klik [muat ulang] kalau menunggu surat.');
  else mascotSay('Semua sudah dibaca. Mikan intip kotaknya lagi tiap 20 detik.');
}
function clearFilters() {
  $('#search').value = ''; $('#receiver').value = '';
  syncFilterBtn();
  state.chip = { type: 'all', value: '' };
  loadEmails().catch(err => toast(err.message));
}
function renderList() {
  const list = $('#email-list');
  const scroll = list.scrollTop;
  // Pertahankan fokus papan ketik saat daftar digambar ulang.
  const active = document.activeElement;
  const focusRow = list.contains(active) ? active.closest('.row')?.dataset.id : null;
  const focusCode = focusRow && active.classList.contains('code-btn');
  list.replaceChildren();
  list.removeAttribute('aria-busy');
  renderStats();
  const emails = visibleEmails();

  if (!emails.length) {
    const box = el('div', null, 'notice');
    const searching = $('#search').value.trim() || $('#receiver').value.trim() || state.chip.type !== 'all';
    box.append(el('strong', searching ? 'Nggak ada email yang cocok' : 'Inbox masih kosong'));
    box.append(el('p', searching
      ? 'Coba longgarkan kata kunci, atau hapus filter aliasnya.'
      : 'Email ke alias apa pun di domain ini akan muncul di sini.'));
    if (searching) box.append(button('Bersihkan filter', 'btn', clearFilters));
    list.append(box);
    return;
  }

  const ol = el('ol', null, 'rows');
  for (const email of emails) {
    const read = readIds.has(email.id);
    const selected = email.id === state.currentId;
    const li = el('li', null, `row${read ? ' row-read' : ''}${selected ? ' active' : ''}`);
    li.dataset.id = email.id;

    const open = button(null, 'row-open', () => openEmail(email.id));
    if (selected) open.setAttribute('aria-current', 'true');
    const sender = senderDisplay(email);
    const main = el('span', null, 'row-main');
    const line1 = el('span', null, 'row-line1');
    if (!read) line1.append(el('span', 'baru', 'new-mark'));
    line1.append(el('span', sender, 'row-sender'));
    line1.append(el('span', aliasOf(email.receiver), 'tag'));
    main.append(line1, el('span', email.subject || '(Tanpa subjek)', 'row-subject'));
    const preview = (email.preview || '').replace(/\s+/g, ' ').trim();
    if (preview) main.append(el('span', preview, 'row-preview'));
    const side = el('span', null, 'row-side');
    const time = el('time', fmtTime(email.received_at), 'row-time');
    if (email.received_at) time.dateTime = email.received_at;
    time.title = fmtFull(email.received_at);
    side.append(time);
    open.append(main, side);
    li.append(open);

    const code = findCode(email.subject, email.preview);
    if (code) {
      li.classList.add('has-code');
      const copy = button(null, 'code-btn', ev => { ev.stopPropagation(); copyText(code, `Kode ${code} disalin`); });
      copy.append(el('b', code), el('small', 'salin'));
      copy.title = 'Salin kode tanpa membuka email';
      copy.setAttribute('aria-label', `Salin kode ${code}`);
      li.append(copy);
    }
    ol.append(li);
  }
  list.append(ol);
  list.scrollTop = scroll;
  if (focusRow) {
    const row = list.querySelector(`.row[data-id="${CSS.escape(focusRow)}"]`);
    row?.querySelector(focusCode ? '.code-btn' : '.row-open')?.focus({ preventScroll: true });
  }
}
function renderSkeleton() {
  const list = $('#email-list');
  list.replaceChildren();
  list.setAttribute('aria-busy', 'true');
  for (let i = 0; i < 9; i++) {
    const row = el('div', null, 'skeleton-row');
    row.setAttribute('aria-hidden', 'true');
    const main = el('span'); main.append(el('i'), el('i'), el('i'));
    const side = el('span'); side.append(el('i'));
    row.append(main, side);
    list.append(row);
  }
}
function setBusy(busy) {
  const btn = $('#refresh');
  btn.setAttribute('aria-busy', String(busy));
  $('#refresh-label').textContent = busy ? 'memuat…' : 'muat ulang';
}
async function loadEmails() {
  if (state.loading) return;
  state.loading = true;
  setBusy(true);
  const first = state.knownIds === null;
  if (first) { renderSkeleton(); $('#status').textContent = 'Memuat…'; mascotSay('Sebentar, Mikan cek kotak suratnya dulu…'); }
  try {
    const params = new URLSearchParams({ limit: '100' });
    if ($('#search').value.trim()) params.set('q', $('#search').value.trim());
    if ($('#receiver').value.trim()) params.set('receiver', $('#receiver').value.trim());
    const data = await api(`/api/emails?${params}`);

    const newOnes = first ? [] : data.emails.filter(e => !state.knownIds.has(e.id));
    state.emails = data.emails;
    state.knownIds = new Set(data.emails.map(e => e.id));

    if (first && !localStorage.getItem('inbox-read-init')) {
      // Kunjungan pertama: yang sudah ada dianggap sudah dibaca,
      // supaya penanda "baru" hanya untuk email yang datang setelah ini.
      for (const e of data.emails) readIds.add(e.id);
      saveRead();
      localStorage.setItem('inbox-read-init', '1');
    }
    renderChips();
    renderList();
    $('#status').textContent = `${data.count} email, diperbarui ${clock(new Date())}`;

    if (newOnes.length) {
      const list = $('#email-list');
      if (list.scrollTop > 320) {
        const pill = $('#new-pill');
        pill.textContent = `↑ ${newOnes.length} email baru`;
        pill.classList.remove('hidden');
      } else {
        toast(newOnes.length === 1 ? `Email baru: ${newOnes[0].subject || senderDisplay(newOnes[0])}` : `${newOnes.length} email baru masuk`);
      }
    }
  } catch (err) {
    if (err.status === 401) { logout('Kode akses tidak diterima. Mungkin sudah diganti, masukkan yang terbaru.'); throw err; }
    if (first) {
      const list = $('#email-list');
      list.replaceChildren();
      list.removeAttribute('aria-busy');
      const box = el('div', null, 'notice error');
      box.append(el('strong', 'Gagal memuat inbox'));
      box.append(el('p', err.message));
      box.append(button('Coba lagi', 'btn', () => loadEmails().catch(() => {})));
      list.append(box);
      $('#status').textContent = '';
      mascotSay('Kotak suratnya belum bisa dibuka. Coba lagi sebentar ya.');
    }
    throw err;
  } finally {
    state.loading = false;
    setBusy(false);
  }
}

/* ---------- detail email ---------- */
function safeHtmlDocument(html, allowImages) {
  const imgSrc = allowImages ? 'https: http: data:' : 'data:';
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${imgSrc}; style-src 'unsafe-inline'; font-src data:; media-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'">
    <meta name="referrer" content="no-referrer">
    <style>body{font:14px/1.6 Verdana,Tahoma,sans-serif;color:#202122;margin:14px;overflow-wrap:break-word}img,table{max-width:100%}img{height:auto}a{color:#0645ad}</style>
    </head><body>${html}</body></html>`;
}
function linkifiedText(text) {
  const box = el('div', null, 'body-text');
  const parts = String(text || '').split(/(https?:\/\/[^\s<>"']+)/g);
  for (const part of parts) {
    if (/^https?:\/\//.test(part)) {
      const a = el('a', part);
      a.href = part; a.target = '_blank'; a.rel = 'noopener noreferrer nofollow';
      box.append(a);
    } else box.append(document.createTextNode(part));
  }
  return box;
}
async function openEmail(id) {
  state.currentId = id;
  readIds.add(id); saveRead();
  renderList();
  const detail = $('#detail');
  $('#detail-empty').classList.add('hidden');
  detail.classList.remove('hidden');
  detail.replaceChildren(detailBar(null), el('p', 'Memuat isi email…', 'detail-loading'));
  if (!document.body.classList.contains('detail-open')) {
    document.body.classList.add('detail-open');
    if (matchMedia('(max-width: 860px)').matches) {
      history.pushState({ email: id }, '');
      state.pushed = true;
    }
  }
  $('#pane-detail').scrollTop = 0;

  let email;
  try {
    ({ email } = await api(`/api/emails/${encodeURIComponent(id)}`));
  } catch (err) {
    if (state.currentId !== id) return;
    detail.replaceChildren(detailBar(null), el('p', `Gagal membuka email: ${err.message}`, 'detail-loading'));
    return;
  }
  if (state.currentId !== id) return; // sudah pindah email lain
  state.current = email;
  renderDetail(email);
}
function closeDetail(fromPop = false) {
  document.body.classList.remove('detail-open');
  if (state.pushed && !fromPop) { state.pushed = false; history.back(); }
  state.pushed = false;
}
function detailBar(email) {
  const bar = el('div', null, 'detail-bar');
  bar.append(button('« Kembali ke daftar', 'link-btn back-link', () => closeDetail()));
  const crumbs = el('span', null, 'crumbs');
  crumbs.append(document.createTextNode('Isi surat'));
  if (email) {
    crumbs.append(document.createTextNode(' » '));
    crumbs.append(el('span', aliasOf(email.receiver), 'mono'));
  }
  bar.append(crumbs, el('span', null, 'spacer'));
  return bar;
}
function renderDetail(email) {
  const detail = $('#detail');
  detail.replaceChildren();
  const canDelete = state.me.scopes.includes('admin') || state.me.scopes.includes('delete');
  const code = findCode(email.subject, email.body_text);
  const subject = email.subject || '(Tanpa subjek)';

  const bar = detailBar(email);
  if (canDelete) {
    const del = button('hapus', 'link-btn bracket danger', async () => {
      const ok = await confirmDialog('Hapus email ini?', `"${subject}" akan dihapus permanen dari inbox bersama.`, 'Hapus');
      if (!ok) return;
      try {
        await api(`/api/emails/${encodeURIComponent(email.id)}`, { method: 'DELETE' });
        toast('Email dihapus');
        state.currentId = null; state.current = null;
        closeDetail();
        $('#detail').classList.add('hidden');
        $('#detail-empty').classList.remove('hidden');
        await loadEmails();
      } catch (err) { toast(err.message); }
    });
    del.setAttribute('aria-label', 'Hapus email ini');
    bar.append(del);
  }
  const page = el('div', null, 'detail-body');
  detail.append(bar, page);
  page.append(el('h1', subject, 'entry-title'));

  // Kepala entri: kotak kode (fieldset bergaris) + infobox metadata bergrid
  const head = el('div', null, 'entry-head');
  if (code) {
    const box = el('fieldset', null, 'code-box');
    box.append(el('legend', 'Kode verifikasi ♡'));
    const line = el('div', null, 'code-line');
    line.append(el('span', code, 'code'));
    line.append(button('Salin kode', 'btn btn-strong', () => copyText(code, `Kode ${code} disalin`)));
    box.append(line);
    const expiry = findExpiry(email.body_text);
    if (expiry) box.append(el('p', expiry, 'expiry'));
    head.append(box);
  }
  const infoWrap = el('div', null, 'infobox-wrap');
  const table = el('table', null, 'grid-table infobox');
  const tbody = el('tbody');
  const row = (label, value, mono) => {
    const tr = el('tr');
    const th = el('th', label); th.scope = 'row';
    tr.append(th, el('td', value, mono ? 'mono' : null));
    tbody.append(tr);
  };
  row('Dari', senderDisplay(email));
  row('Alamat', email.sender || '—', true);
  row('Untuk', email.receiver || '—', true);
  row('Diterima', fmtFull(email.received_at));
  if (email.attachments?.length) row('Lampiran', `${email.attachments.length} berkas`);
  table.append(tbody);
  infoWrap.append(table);
  head.append(infoWrap);
  page.append(head);

  if (email.attachments?.length) {
    const attRule = el('h2', null, 'star-rule');
    attRule.append(el('span', `☆ lampiran (${email.attachments.length}) ☆`));
    page.append(attRule);
    const wrap = el('ul', null, 'attachments');
    for (const a of email.attachments) {
      const item = el('li', null, 'attachment');
      const grow = el('span', null, 'grow');
      grow.append(document.createTextNode(a.filename || '(tanpa nama)'));
      grow.append(el('small', [a.mime_type, fmtSize(a.size), a.stored ? '' : 'isi tidak disimpan (R2 nonaktif)'].filter(Boolean).join(', ')));
      item.append(grow);
      if (a.stored) {
        item.append(button('Unduh', 'btn', async () => {
          const res = await fetch(`/api/attachments/${encodeURIComponent(a.id)}/download`, {
            headers: { authorization: `Bearer ${state.token}` },
          });
          if (!res.ok) return toast('Unduhan gagal');
          const url = URL.createObjectURL(await res.blob());
          const link = document.createElement('a');
          link.href = url; link.download = a.filename || 'attachment'; link.click();
          URL.revokeObjectURL(url);
        }));
      }
      wrap.append(item);
    }
    page.append(wrap);
  }

  // Isi: HTML (iframe sandbox) atau teks. Email berkode default ke teks, lebih jernih.
  // Gambar eksternal tampil secara default; tombolnya untuk menyembunyikan.
  let mode = email.body_html && !code ? 'html' : 'text';
  let allowImages = true;
  const bodyBox = el('div', null, 'body-box');
  const renderBody = () => {
    bodyBox.replaceChildren();
    if (mode === 'html' && email.body_html) {
      const frame = document.createElement('iframe');
      frame.className = 'email-frame';
      frame.title = 'Isi email HTML';
      frame.setAttribute('sandbox', '');
      frame.referrerPolicy = 'no-referrer';
      frame.srcdoc = safeHtmlDocument(email.body_html, allowImages);
      bodyBox.append(frame);
    } else {
      bodyBox.append(linkifiedText(email.body_text || '(Tidak ada isi pesan)'));
    }
  };

  const viewBar = el('div', null, 'view-bar');
  const links = el('div', null, 'view-links');
  if (email.body_html) {
    const tabs = el('div', null, 'view-tabs');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', 'Cara menampilkan isi');
    const bHtml = button('Tampilan asli', 'tab');
    const bText = button('Teks saja', 'tab');
    const imgBtn = button(null, 'link-btn bracket');
    const sync = () => {
      bHtml.setAttribute('aria-pressed', String(mode === 'html'));
      bText.setAttribute('aria-pressed', String(mode === 'text'));
      imgBtn.classList.toggle('hidden', mode !== 'html');
      imgBtn.textContent = allowImages ? 'sembunyikan gambar' : 'tampilkan gambar';
    };
    bHtml.onclick = () => { if (mode === 'html') return; mode = 'html'; sync(); renderBody(); };
    bText.onclick = () => { if (mode === 'text') return; mode = 'text'; sync(); renderBody(); };
    imgBtn.onclick = () => { allowImages = !allowImages; sync(); renderBody(); };
    tabs.append(bHtml, bText);
    viewBar.append(tabs);
    links.append(imgBtn);
    sync();
  }
  links.append(button('salin isi teks', 'link-btn bracket', () => copyText(email.body_text || '', 'Isi email disalin')));
  viewBar.append(links);
  const rule = el('p', null, 'star-rule');
  rule.append(el('span', '☆ isi surat ☆'));
  page.append(rule, viewBar, bodyBox);
  renderBody();

  const foot = el('p', null, 'entry-foot');
  foot.append(document.createTextNode(`Email ini diterima ${fmtFull(email.received_at)}`));
  if (email.raw_size) foot.append(document.createTextNode(`, ukuran mentah ${fmtSize(email.raw_size)}`));
  foot.append(document.createTextNode('. ID: '));
  foot.append(el('span', email.id, 'mono'));
  page.append(foot);
}

/* ---------- dialog ---------- */
function confirmDialog(title, text, okLabel = 'Ya, lanjutkan') {
  return new Promise(resolve => {
    const dlg = $('#confirm-dialog');
    let result = false;
    $('#confirm-title').textContent = title;
    $('#confirm-text').textContent = text;
    $('#confirm-ok').textContent = okLabel;
    $('#confirm-ok').onclick = () => { result = true; dlg.close(); };
    $('#confirm-cancel').onclick = () => dlg.close();
    dlg.onclose = () => { dlg.onclose = null; resolve(result); };
    dlg.showModal();
    $('#confirm-cancel').focus();
  });
}
for (const dlg of $$('dialog.win')) {
  dlg.addEventListener('click', e => {
    if (e.target !== dlg) return; // klik di backdrop menarget <dialog> itu sendiri
    const r = dlg.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
  });
  dlg.querySelector('[data-close]')?.addEventListener('click', () => dlg.close());
}

/* ---------- token terpisah (admin) ---------- */
async function loadTokens() {
  const data = await api('/api/tokens');
  const list = $('#token-list');
  list.replaceChildren();
  if (!data.tokens.length) list.append(el('p', 'Belum ada token terpisah.', 'muted'));
  for (const token of data.tokens) {
    const row = el('div', null, 'token-row');
    const grow = el('span', null, 'grow');
    grow.append(document.createTextNode(token.name));
    if (token.revoked_at) grow.append(el('span', ' [dicabut]', 'revoked'));
    grow.append(el('small', `${token.scopes.join(', ')}; alias ${token.alias_patterns.join(', ')}${token.expires_at ? `; s.d. ${fmtFull(token.expires_at)}` : ''}`));
    row.append(grow);
    if (!token.revoked_at && token.id !== state.me.id) {
      row.append(button('Cabut', 'btn btn-danger', async () => {
        if (!await confirmDialog('Cabut token ini?', `Token "${token.name}" langsung tidak bisa dipakai lagi.`, 'Cabut')) return;
        try { await api(`/api/tokens/${encodeURIComponent(token.id)}`, { method: 'DELETE' }); await loadTokens(); }
        catch (err) { toast(err.message); }
      }));
    }
    list.append(row);
  }
}

/* ---------- peristiwa ---------- */
$('#login-form').onsubmit = async e => {
  e.preventDefault();
  $('#login-error').textContent = '';
  $('#login-submit').disabled = true;
  $('#login-submit').textContent = 'Memeriksa…';
  try {
    await login($('#token').value.trim(), $('#remember').checked);
    $('#token').value = '';
  } catch (err) {
    $('#login-error').textContent = err.status === 401
      ? 'Kode akses tidak diterima. Periksa lagi, mungkin ada spasi ikut tersalin.'
      : `Gagal masuk: ${err.message}`;
  } finally {
    $('#login-submit').disabled = false;
    $('#login-submit').textContent = 'Masuk ke inbox';
  }
};
$('#toggle-token').onclick = () => {
  const input = $('#token');
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  $('#toggle-token').textContent = show ? 'Sembunyikan' : 'Lihat';
  $('#toggle-token').setAttribute('aria-pressed', String(show));
};
$('#logout').onclick = () => { $('#menu-dialog').close(); logout(); };
$('#menu-btn').onclick = () => $('#menu-dialog').showModal();
$('#refresh').onclick = () => loadEmails().catch(err => toast(err.message));

const syncFilterBtn = () => $('#filter-btn').classList.toggle('on', Boolean($('#receiver').value.trim()));
$('#filter-btn').onclick = () => {
  const row = $('#filter-row');
  const open = row.classList.toggle('hidden') === false;
  $('#filter-btn').setAttribute('aria-expanded', String(open));
  if (open) $('#receiver').focus();
};
$('#new-pill').onclick = () => {
  $('#email-list').scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  $('#new-pill').classList.add('hidden');
};
$('#email-list').addEventListener('scroll', e => {
  if (e.target.scrollTop < 120) $('#new-pill').classList.add('hidden');
}, { passive: true });

let debounce;
for (const id of ['#search', '#receiver']) {
  $(id).addEventListener('input', () => {
    syncFilterBtn();
    clearTimeout(debounce);
    debounce = setTimeout(() => loadEmails().catch(err => toast(err.message)), 350);
  });
}
$('#search-form').onsubmit = e => {
  e.preventDefault();
  clearTimeout(debounce);
  loadEmails().catch(err => toast(err.message));
};

/* Muat ulang otomatis: hanya saat tab terlihat & sudah masuk. */
const autoBox = $('#auto');
autoBox.checked = localStorage.getItem('inbox-auto') !== '0';
const syncLive = () => {
  const live = $('#live-state');
  live.textContent = autoBox.checked ? 'otomatis tiap 20 dtk' : 'otomatis mati';
  live.classList.toggle('off', !autoBox.checked);
};
autoBox.onchange = () => {
  localStorage.setItem('inbox-auto', autoBox.checked ? '1' : '0');
  syncLive();
  if (state.me && state.knownIds) renderStats();
};
syncLive();
setInterval(() => {
  if (!autoBox.checked || !state.me || document.hidden || state.loading) return;
  loadEmails().catch(() => {});
}, AUTO_MS);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && autoBox.checked && state.me) loadEmails().catch(() => {});
});

$('#token-form').onsubmit = async e => {
  e.preventDefault();
  const form = new FormData(e.target);
  const aliases = String(form.get('aliases') || '').split(',').map(s => s.trim()).filter(Boolean);
  const body = {
    name: form.get('name'),
    scopes: String(form.get('scopes')).split(','),
    alias_patterns: aliases.length ? aliases : ['*'],
  };
  if (form.get('days')) body.expires_in_days = Number(form.get('days'));
  try {
    const data = await api('/api/tokens', { method: 'POST', body: JSON.stringify(body) });
    $('#new-token-value').textContent = data.token;
    $('#new-token').classList.remove('hidden');
    $('#copy-new-token').onclick = () => copyText(data.token, 'Token disalin');
    e.target.reset();
    await loadTokens();
  } catch (err) { toast(err.message); }
};

/* Tombol kembali Android / browser menutup detail, bukan keluar inbox. */
addEventListener('popstate', () => {
  if (document.body.classList.contains('detail-open')) closeDetail(true);
});
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return; // dialog menangani tombolnya sendiri
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '');
  if (e.key === '/' && !typing && state.me) { e.preventDefault(); $('#search').focus(); }
  if (e.key === 'Escape' && document.body.classList.contains('detail-open')) closeDetail();
  if ((e.key === 'j' || e.key === 'k') && !typing && state.me) {
    const emails = visibleEmails();
    if (!emails.length) return;
    const idx = emails.findIndex(em => em.id === state.currentId);
    const next = e.key === 'j'
      ? emails[Math.min(idx + 1, emails.length - 1)]
      : emails[Math.max(idx - 1, 0)];
    if (next && next.id !== state.currentId) {
      openEmail(next.id);
      document.querySelector(`.row[data-id="${CSS.escape(next.id)}"]`)?.scrollIntoView({ block: 'nearest' });
    }
  }
});

/* Widget jam: hanya berdetak saat sudah masuk dan tab terlihat. */
function tickClock() {
  const now = new Date();
  $('#clock-time').textContent = clock(now);
  $('#clock-date').textContent = `${DAYS[now.getDay()]}, ${now.getDate()} ${MONTHS[now.getMonth()]} ${now.getFullYear()}`;
}
setInterval(() => { if (state.me && !document.hidden) tickClock(); }, 1000);

/* ---------- mulai ---------- */
$('#page-foot').textContent = `Halaman dibuka pukul ${clock(new Date())}.`;
const visits = (Number(localStorage.getItem('inbox-visits')) || 0) + 1;
localStorage.setItem('inbox-visits', String(visits));
setDigits($('#visit-ctr'), visits);
for (const id of ['#st-total', '#st-otp', '#st-unread', '#st-alias']) setDigits($(id), 0);
if (state.token) {
  login(state.token, Boolean(localStorage.getItem('inbox-token')))
    .catch(err => { if (err.status === 401) logout('Sesi lama tidak diterima lagi. Masukkan kode akses terbaru.'); else showLogin(`Gagal menyambung: ${err.message}`); });
} else {
  showLogin();
}
