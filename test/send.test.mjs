import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { sha256Hex } from '../src/index.js';
import { FakeD1 } from './fake-d1.mjs';

const DOMAIN = 'example.com';
async function setup(extraEnv = {}) {
  const DB = new FakeD1();
  const adminToken = 'inbox_admin.test-secret';
  DB.tokens.push({id:'admin',name:'Admin',token_hash:await sha256Hex(adminToken),scopes:'["admin"]',alias_patterns:'["*"]',expires_at:null,revoked_at:null,last_used_at:null,created_at:new Date().toISOString(),created_by:'bootstrap'});
  const env = { DB, ASSETS:{fetch:async()=>new Response('ok')}, MAIL_DOMAIN:DOMAIN, RETENTION_DAYS:'0', ...extraEnv };
  const call = (path, token=adminToken, options={}) => worker.fetch(new Request(`https://inbox.example${path}`, {
    ...options, headers:{authorization:`Bearer ${token}`,'content-type':'application/json',...(options.headers||{})}
  }), env);
  const send = (body, token) => call('/api/send', token, {method:'POST', body:JSON.stringify(body)});
  return {DB, env, adminToken, call, send};
}
function mockResend(handler) {
  const calls = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options) => { calls.push({url, options}); return handler(url, options); };
  return { calls, restore: () => { globalThis.fetch = original; } };
}
const okResend = () => new Response(JSON.stringify({id:'resend-123'}), {status:200, headers:{'content-type':'application/json'}});

test('me reports send unconfigured and sending answers 503', async () => {
  const {call, send} = await setup();
  const me = await (await call('/api/me')).json();
  assert.equal(me.send_configured, false);
  assert.equal(me.can_send, false);
  assert.equal(me.mail_domain, DOMAIN);
  const res = await send({from_alias:'github.service', to:'person@example.org', subject:'Hello', text:'Body'});
  assert.equal(res.status, 503);
  assert.equal((await res.json()).error.code, 'send_not_configured');
});

test('send scope: read-only token rejected, token creation accepts send', async () => {
  const {call, send} = await setup({RESEND_API_KEY:'test-key'});
  const readOnly = await (await call('/api/tokens', undefined, {method:'POST', body:JSON.stringify({name:'Baca', scopes:['read']})})).json();
  assert.equal((await send({from_alias:'a', to:'b@example.com', subject:'S', text:'T'}, readOnly.token)).status, 403);
  const sender = await (await call('/api/tokens', undefined, {method:'POST', body:JSON.stringify({name:'Kirim', scopes:['read','send'], alias_patterns:['github.*']})})).json();
  assert.deepEqual(sender.metadata.scopes, ['read','send']);
  const me = await (await call('/api/me', sender.token)).json();
  assert.equal(me.send_configured, true);
  assert.equal(me.can_send, true);
  const bad = await call('/api/tokens', undefined, {method:'POST', body:JSON.stringify({name:'X', scopes:['terbang']})});
  assert.equal(bad.status, 400);
});

test('sender validation: other domain and out-of-pattern alias rejected', async () => {
  const {call, send, DB} = await setup({RESEND_API_KEY:'test-key'});
  const sender = await (await call('/api/tokens', undefined, {method:'POST', body:JSON.stringify({name:'Kirim', scopes:['send'], alias_patterns:['github.*']})})).json();
  const mock = mockResend(okResend);
  try {
    assert.equal((await send({from:'bank@'+DOMAIN, to:'b@example.com', subject:'S', text:'T'}, sender.token)).status, 403);
    assert.equal((await send({from:'github.service@lain.example', to:'b@example.com', subject:'S', text:'T'}, sender.token)).status, 400);
    assert.equal((await send({from_alias:'github.service', to:'bukan-email', subject:'S', text:'T'}, sender.token)).status, 400);
    assert.equal((await send({from_alias:'github.service', to:['1@e.co','2@e.co','3@e.co','4@e.co','5@e.co','6@e.co'], subject:'S', text:'T'}, sender.token)).status, 400);
    assert.equal((await send({from_alias:'github.service', to:'b@example.com', subject:'x'.repeat(201), text:'T'}, sender.token)).status, 400);
    assert.equal((await send({from_alias:'github.service', to:'b@example.com', subject:'S', text:'x'.repeat(50001)}, sender.token)).status, 400);
    assert.equal(mock.calls.length, 0);
    assert.equal(DB.sent.length, 0);
  } finally { mock.restore(); }
});

test('successful send is stored, audited, and readable in Sent', async () => {
  const {call, send, DB} = await setup({RESEND_API_KEY:'test-key'});
  const mock = mockResend(okResend);
  try {
    const res = await send({from_alias:'github.service', to:'person@example.org, cc@example.com', subject:'Hello', text:'Letter body'});
    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(data.sent.provider_id, 'resend-123');
    assert.equal(data.sent.from_addr, 'github.service@'+DOMAIN);
    assert.deepEqual(data.sent.to_addrs, ['person@example.org','cc@example.com']);
    const payload = JSON.parse(mock.calls[0].options.body);
    assert.equal(mock.calls[0].url, 'https://api.resend.com/emails');
    assert.equal(payload.from, 'github.service@'+DOMAIN);
    assert.equal(mock.calls[0].options.headers.authorization, 'Bearer test-key');
    assert.equal(DB.sent.length, 1);
    assert.ok(DB.audit.some(a => a.action === 'email.send' && a.target_id === data.sent.id));
    const list = await (await call('/api/sent')).json();
    assert.equal(list.count, 1);
    assert.equal(list.sent[0].preview, 'Letter body');
    const detail = await (await call(`/api/sent/${data.sent.id}`)).json();
    assert.equal(detail.sent.body_text, 'Letter body');
  } finally { mock.restore(); }
});

test('reply: recipient/subject/sender defaults and threading headers', async () => {
  const {send, DB} = await setup({RESEND_API_KEY:'test-key'});
  DB.emails.push({id:'orig-1', message_id:'<abc@example.org>', receiver:'github.service@'+DOMAIN,
    receiver_local:'github.service', sender:'sender@example.org', sender_name:'Example Sender',
    subject:'live-executor as an agent skill', body_text:'Halo', body_html:null,
    headers_json:'{}', raw_size:10, received_at:new Date().toISOString()});
  const mock = mockResend(okResend);
  try {
    const res = await send({in_reply_to_email_id:'orig-1', text:'Terima kasih, ini balasanku.'});
    assert.equal(res.status, 201);
    const payload = JSON.parse(mock.calls[0].options.body);
    assert.equal(payload.from, 'github.service@'+DOMAIN);
    assert.deepEqual(payload.to, ['sender@example.org']);
    assert.equal(payload.subject, 'Re: live-executor as an agent skill');
    assert.equal(payload.headers['In-Reply-To'], '<abc@example.org>');
    assert.equal(payload.headers.References, '<abc@example.org>');
    assert.equal(DB.sent[0].in_reply_to, '<abc@example.org>');
  } finally { mock.restore(); }
});

test('replying to another alias with a limited token answers 404', async () => {
  const {call, send, DB} = await setup({RESEND_API_KEY:'test-key'});
  DB.emails.push({id:'orig-2', message_id:'<x@y>', receiver:'bank@'+DOMAIN, receiver_local:'bank',
    sender:'a@b.co', sender_name:null, subject:'Rahasia', body_text:'', body_html:null,
    headers_json:'{}', raw_size:1, received_at:new Date().toISOString()});
  const sender = await (await call('/api/tokens', undefined, {method:'POST', body:JSON.stringify({name:'Kirim', scopes:['send'], alias_patterns:['github.*']})})).json();
  const res = await send({in_reply_to_email_id:'orig-2', text:'Halo'}, sender.token);
  assert.equal(res.status, 404);
  // Folder Terkirim juga menghormati pola alias.
  DB.sent.push({id:'s1', provider:'resend', provider_id:'p1', from_addr:'bank@'+DOMAIN, to_addrs:'["a@b.co"]',
    subject:'Dari bank', body_text:'x', in_reply_to:null, refs:null, token_id:'admin', token_name:'Admin',
    status:'sent', created_at:new Date().toISOString()});
  const list = await (await call('/api/sent', sender.token)).json();
  assert.equal(list.count, 0);
  assert.equal((await call('/api/sent/s1', sender.token)).status, 404);
});

test('rate limit 20/hour per token answers 429 without calling Resend', async () => {
  const {send, DB} = await setup({RESEND_API_KEY:'test-key'});
  for (let i = 0; i < 20; i++) {
    DB.sent.push({id:`s${i}`, provider:'resend', provider_id:`p${i}`, from_addr:'a@'+DOMAIN,
      to_addrs:'["b@example.com"]', subject:'S', body_text:'T', in_reply_to:null, refs:null,
      token_id:'admin', token_name:'Admin', status:'sent', created_at:new Date().toISOString()});
  }
  const mock = mockResend(okResend);
  try {
    const res = await send({from_alias:'a', to:'b@example.com', subject:'S', text:'T'});
    assert.equal(res.status, 429);
    assert.equal((await res.json()).error.code, 'send_rate_limited');
    assert.equal(mock.calls.length, 0);
  } finally { mock.restore(); }
});

test('Resend error becomes a concise 502, key not leaked, not stored', async () => {
  const {send, DB} = await setup({RESEND_API_KEY:'test-key-rahasia'});
  const mock = mockResend(() => new Response(
    JSON.stringify({name:'validation_error', message:'Domain belum verified untuk test-key-rahasia'}),
    {status:403, headers:{'content-type':'application/json'}}));
  try {
    const res = await send({from_alias:'a', to:'b@example.com', subject:'S', text:'T'});
    assert.equal(res.status, 502);
    const data = await res.json();
    assert.equal(data.error.code, 'provider_error');
    assert.ok(!JSON.stringify(data).includes('test-key-rahasia'));
    assert.equal(DB.sent.length, 0);
  } finally { mock.restore(); }
});

test('generic secret name MAIL_SEND_API_KEY + MAIL_SEND_PROVIDER works', async () => {
  const {call, send} = await setup({MAIL_SEND_PROVIDER:'resend', MAIL_SEND_API_KEY:'generic-key'});
  const me = await (await call('/api/me')).json();
  assert.equal(me.send_configured, true);
  assert.equal(me.send_provider, 'resend');
  const mock = mockResend(okResend);
  try {
    const res = await send({from_alias:'github.service', to:'b@example.com', subject:'S', text:'T'});
    assert.equal(res.status, 201);
    assert.equal(mock.calls[0].options.headers.authorization, 'Bearer generic-key');
  } finally { mock.restore(); }
});

test('unsupported provider answers 503 without sending', async () => {
  const {call, send} = await setup({MAIL_SEND_PROVIDER:'brevo', MAIL_SEND_API_KEY:'k'});
  const me = await (await call('/api/me')).json();
  assert.equal(me.send_configured, false);
  assert.equal(me.send_provider, 'brevo');
  const res = await send({from_alias:'github.service', to:'b@example.com', subject:'S', text:'T'});
  assert.equal(res.status, 503);
  assert.equal((await res.json()).error.code, 'send_provider_unsupported');
});

test('reply uses From/Reply-To headers, not the envelope bounce address', async () => {
  const {call, send, DB} = await setup({MAIL_SEND_API_KEY:'test-key'});
  DB.emails.push({id:'e-bounce',message_id:'<m1@rsend.example>',receiver:'tes2.service@'+DOMAIN,receiver_local:'tes2.service',
    sender:'tes.service@'+DOMAIN,sender_name:null,subject:'Test',body_text:'hello',body_html:null,
    headers_json:JSON.stringify({'envelope-from':'0106abc@rsend.'+DOMAIN,from:'tes.service@'+DOMAIN}),
    raw_size:10,received_at:new Date().toISOString()});
  const detail = await (await call('/api/emails/e-bounce')).json();
  assert.equal(detail.email.reply_to, 'tes.service@'+DOMAIN);
  const mock = mockResend(okResend);
  try {
    const res = await send({in_reply_to_email_id:'e-bounce', text:'Reply'});
    assert.equal(res.status, 201);
    const payload = JSON.parse(mock.calls[0].options.body);
    assert.deepEqual(payload.to, ['tes.service@'+DOMAIN]);
    assert.equal(payload.from, 'tes2.service@'+DOMAIN);
  } finally { mock.restore(); }
});
