#!/usr/bin/env node
// CLI/client for the catch-all inbox. No website needed.
// Env: INBOX_URL (default https://inbox.example.com), INBOX_CODE (shared access code or token)
const base = (process.env.INBOX_URL || 'https://inbox.example.com').replace(/\/$/, '');
const code = process.env.INBOX_CODE || process.env.ACCESS_CODE || '';
const [cmd='help', ...args] = process.argv.slice(2);
function opt(name, fallback='') { const i=args.indexOf('--'+name); return i>=0 ? args[i+1] : fallback; }
function has(name){return args.includes('--'+name)}
async function api(path, init={}) {
  const headers={...(init.headers||{})};
  if(code) headers['x-access-code']=code;
  if(init.body) headers['content-type']='application/json';
  const r=await fetch(base+path,{...init,headers});
  const text=await r.text(); let data; try{data=JSON.parse(text)}catch{data=text}
  if(!r.ok) throw new Error(`${r.status} ${typeof data==='string'?data:JSON.stringify(data)}`);
  return data;
}
function qs(obj){const p=new URLSearchParams();for(const[k,v]of Object.entries(obj))if(v!==''&&v!=null)p.set(k,v);const s=p.toString();return s?'?'+s:''}
try {
  let out;
  if(cmd==='health') out=await api('/api/health');
  else if(cmd==='me') out=await api('/api/me');
  else if(cmd==='list'||cmd==='search') out=await api('/api/emails'+qs({q:opt('q',cmd==='search'?args.filter(a=>!a.startsWith('--')).join(' '):''),receiver:opt('receiver'),sender:opt('sender'),since:opt('since'),limit:opt('limit','20')}));
  else if(cmd==='wait') {
    const deadline=Date.now()+Number(opt('timeout','120'))*1000;
    const since=opt('since',new Date(Date.now()-60_000).toISOString());
    while(true){
      out=await api('/api/emails/wait'+qs({receiver:opt('receiver'),sender:opt('sender'),q:opt('q'),since,timeout:'25'}));
      if(out.email||Date.now()>=deadline) break;
    }
  }
  else if(cmd==='get') out=await api('/api/emails/'+encodeURIComponent(args[0]));
  else if(cmd==='delete') out=await api('/api/emails/'+encodeURIComponent(args[0]),{method:'DELETE'});
  else if(cmd==='tokens') out=await api('/api/tokens');
  else if(cmd==='help') out={usage:[
    'INBOX_URL=https://inbox.example.com INBOX_CODE=... node scripts/inbox.mjs health',
    'INBOX_CODE=... node scripts/inbox.mjs list --receiver service@example.com --limit 20',
    'INBOX_CODE=... node scripts/inbox.mjs search verification --sender github.com',
    'INBOX_CODE=... node scripts/inbox.mjs wait --receiver service@example.com --timeout 180',
    'INBOX_CODE=... node scripts/inbox.mjs get <id>',
    'INBOX_CODE=... node scripts/inbox.mjs delete <id>'
  ],base};
  else throw new Error('unknown command: '+cmd);
  console.log(JSON.stringify(out,null,has('compact')?0:2));
} catch(e){ console.error(String(e.message||e)); process.exit(1); }
