import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { aliasAllowed, sha256Hex, handleEmail } from '../src/index.js';
import { FakeD1 } from './fake-d1.mjs';

async function setup() {
  const DB = new FakeD1();
  const adminToken = 'inbox_admin.test-secret';
  DB.tokens.push({id:'admin',name:'Admin',token_hash:await sha256Hex(adminToken),scopes:'["admin"]',alias_patterns:'["*"]',expires_at:null,revoked_at:null,last_used_at:null,created_at:new Date().toISOString(),created_by:'bootstrap'});
  const env = { DB, ASSETS:{fetch:async()=>new Response('ok')}, MAIL_DOMAIN:'example.com', RETENTION_DAYS:'0' };
  const call = (path, token=adminToken, options={}) => worker.fetch(new Request(`https://inbox.example${path}`, {
    ...options, headers:{authorization:`Bearer ${token}`,'content-type':'application/json',...(options.headers||{})}
  }), env);
  return {DB,env,adminToken,call};
}
const rawEmail = `From: Sender <sender@example.com>\r\nTo: github.service@example.com\r\nSubject: Sign-in code\r\nMessage-ID: <abc@example.com>\r\nMIME-Version: 1.0\r\nContent-Type: multipart/alternative; boundary=x\r\n\r\n--x\r\nContent-Type: text/plain; charset=utf-8\r\n\r\nCode 123456\r\n--x\r\nContent-Type: text/html; charset=utf-8\r\n\r\n<p>Code <b>123456</b></p><script>alert(1)</script>\r\n--x--\r\n`;
function message(raw=rawEmail,to='github.service@example.com') {
  return {to,from:'sender@example.com',raw:new Blob([raw]).stream(),headers:new Headers({'message-id':'<abc@example.com>'}),setReject(){throw new Error('rejected')}};
}
test('alias patterns', () => {
  assert.equal(aliasAllowed(['github.*'],'github.service@example.com'), true);
  assert.equal(aliasAllowed(['github.*'],'bank@example.com'), false);
  assert.equal(aliasAllowed(['*@*'],'bank@example.com'), true);
});
test('health and unauthorized', async () => {
  const {call}=await setup();
  assert.equal((await worker.fetch(new Request('https://x/api/health'),{DB:new FakeD1()})).status,200);
  assert.equal((await call('/api/emails','wrong')).status,401);
});
test('email ingestion, list/get/wait/delete', async () => {
  const {env,call,DB}=await setup();
  await handleEmail(message(),env);
  assert.equal(DB.emails.length,1);
  assert.match(DB.emails[0].body_text,/123456/);
  assert.match(DB.emails[0].body_html,/script/); // stored raw; UI isolates it in sandboxed iframe
  const list=await (await call('/api/emails?receiver=github.service@example.com')).json();
  assert.equal(list.count,1);
  const id=list.emails[0].id;
  const detail=await (await call(`/api/emails/${id}`)).json();
  assert.equal(detail.email.subject,'Sign-in code');
  const waited=await (await call(`/api/emails/wait?since=${encodeURIComponent(new Date(Date.now()-60000).toISOString())}&timeout=1`)).json();
  assert.equal(waited.email.id,id);
  assert.equal((await call(`/api/emails/${id}`,undefined,{method:'DELETE'})).status,200);
  assert.equal(DB.emails.length,0);
});
test('scoped token cannot see other aliases or delete', async () => {
  const {env,call}=await setup();
  await handleEmail(message(),env);
  await handleEmail(message(rawEmail.replaceAll('github.service','bank'),'bank@example.com'),env);
  const created=await (await call('/api/tokens',undefined,{method:'POST',body:JSON.stringify({name:'AI',scopes:['read'],alias_patterns:['github.*'],expires_in_days:30})})).json();
  assert.ok(created.token.startsWith('inbox_'));
  const list=await (await call('/api/emails',created.token)).json();
  assert.equal(list.count,1); assert.match(list.emails[0].receiver,/github/);
  assert.equal((await call(`/api/emails/${list.emails[0].id}`,created.token,{method:'DELETE'})).status,403);
  assert.equal((await call(`/api/tokens/${created.metadata.id}`,undefined,{method:'DELETE'})).status,200);
  assert.equal((await call('/api/emails',created.token)).status,401);
});

test('sender comes from the From header, envelope bounce stored separately', async () => {
  const {env,DB}=await setup();
  const m=message(); m.from='0106abc@rsend.example.com';
  await handleEmail(m,env);
  assert.equal(DB.emails[0].sender,'sender@example.com');
  assert.equal(JSON.parse(DB.emails[0].headers_json)['envelope-from'],'0106abc@rsend.example.com');
});

test('banner upload, serve, delete; read token cannot set it', async () => {
  const {env,call}=await setup();
  const png = Buffer.from([0x89,0x50,0x4e,0x47]).toString('base64');
  assert.equal((await call('/api/banner',undefined,{method:'POST',body:JSON.stringify({mime_type:'image/png',data_base64:png})})).status,200);
  const served = await worker.fetch(new Request('https://inbox.example/banner.webp'), env);
  assert.equal(served.status,200);
  assert.equal(served.headers.get('content-type'),'image/png');
  assert.deepEqual([...new Uint8Array(await served.arrayBuffer())],[0x89,0x50,0x4e,0x47]);
  const created=await (await call('/api/tokens',undefined,{method:'POST',body:JSON.stringify({name:'R',scopes:['read']})})).json();
  assert.equal((await call('/api/banner',created.token,{method:'POST',body:JSON.stringify({mime_type:'image/png',data_base64:png})})).status,403);
  assert.equal((await call('/api/banner',undefined,{method:'POST',body:JSON.stringify({mime_type:'text/html',data_base64:png})})).status,400);
  assert.equal((await call('/api/banner',undefined,{method:'DELETE'})).status,200);
});
