export class FakeD1 {
  constructor() { this.tokens=[]; this.emails=[]; this.attachments=[]; this.audit=[]; this.sent=[]; this.settings={}; }
  prepare(sql) {
    const db=this; let binds=[];
    const stmt={
      bind(...args){binds=args;return stmt;},
      async first(){
        if(sql.includes('FROM settings')) return db.settings.banner||null;
        if(sql.includes('FROM api_tokens WHERE token_hash')) return db.tokens.find(t=>t.token_hash===binds[0])||null;
        if(sql.includes('COUNT(*)') && sql.includes('FROM sent_emails')) return {n:db.sent.filter(s=>s.token_id===binds[0]&&s.created_at>=binds[1]).length};
        if(sql.includes('FROM sent_emails WHERE id')) return db.sent.find(s=>s.id===binds[0])||null;
        if(sql.includes('FROM emails WHERE id')) return db.emails.find(e=>e.id===binds[0])||null;
        if(sql.includes('FROM attachments a')) { const a=db.attachments.find(x=>x.id===binds[0]); if(!a)return null; const e=db.emails.find(x=>x.id===a.email_id); return {...a,receiver:e.receiver}; }
        if(sql.includes('SELECT r2_key FROM attachments')) return db.attachments.find(a=>a.id===binds[0])||null;
        return null;
      },
      async all(){
        if(sql.includes('FROM api_tokens ORDER')) return {results:[...db.tokens]};
        if(sql.includes('FROM audit_log')) return {results:db.audit.slice(0,binds[0])};
        if(sql.includes('FROM sent_emails')) {
          let rows=[...db.sent].sort((a,b)=>b.created_at.localeCompare(a.created_at));
          if(sql.includes('LIKE ?')) { const q=String(binds[0]).replaceAll('%','').replaceAll('\\',''); rows=rows.filter(s=>(s.subject+s.from_addr+s.to_addrs+s.body_text).toLowerCase().includes(q)); }
          return {results:rows};
        }
        if(sql.includes('FROM attachments WHERE email_id')) return {results:db.attachments.filter(a=>a.email_id===binds[0]).map(a=>({...a,stored:a.r2_key?1:0}))};
        if(sql.includes('FROM emails')) {
          let rows=[...db.emails].sort((a,b)=>b.received_at.localeCompare(a.received_at));
          // Test fake intentionally applies only receiver/since/q broad checks used in tests.
          if(sql.includes('receiver = ?')) rows=rows.filter(e=>e.receiver===binds.find(x=>String(x).includes('@')));
          if(sql.includes('received_at >=')) rows=rows.filter(e=>e.received_at>=binds.find(x=>String(x).includes('T')));
          return {results:rows.map(e=>({...e,preview:e.body_text.slice(0,500),has_html:e.body_html?1:0}))};
        }
        return {results:[]};
      },
      async run(){
        if(sql.startsWith('INSERT INTO api_tokens')) db.tokens.push({id:binds[0],name:binds[1],token_hash:binds[2],scopes:binds[3],alias_patterns:binds[4],expires_at:binds[5],created_by:binds[6],revoked_at:null,last_used_at:null,created_at:new Date().toISOString()});
        else if(sql.startsWith('UPDATE api_tokens SET last_used_at')) { const t=db.tokens.find(x=>x.id===binds[1]); if(t)t.last_used_at=binds[0]; }
        else if(sql.startsWith('UPDATE api_tokens SET revoked_at')) { const t=db.tokens.find(x=>x.id===binds[1]&&!x.revoked_at); if(t)t.revoked_at=binds[0]; return {meta:{changes:t?1:0}}; }
        else if(sql.startsWith('INSERT INTO emails')) db.emails.push({id:binds[0],message_id:binds[1],receiver:binds[2],receiver_local:binds[3],sender:binds[4],sender_name:binds[5],subject:binds[6],body_text:binds[7],body_html:binds[8],headers_json:binds[9],raw_size:binds[10],received_at:new Date().toISOString()});
        else if(sql.startsWith('INSERT INTO attachments')) db.attachments.push({id:binds[0],email_id:binds[1],filename:binds[2],mime_type:binds[3],size:binds[4],disposition:binds[5],content_id:binds[6],r2_key:binds[7]});
        else if(sql.startsWith('INSERT INTO audit_log')) db.audit.push({id:binds[0],actor_token_id:binds[1],actor_name:binds[2],action:binds[3],target_type:binds[4],target_id:binds[5],detail_json:binds[6]});
        else if(sql.startsWith('INSERT INTO sent_emails')) db.sent.push({id:binds[0],provider:binds[1],provider_id:binds[2],from_addr:binds[3],to_addrs:binds[4],subject:binds[5],body_text:binds[6],in_reply_to:binds[7],refs:binds[8],token_id:binds[9],token_name:binds[10],status:binds[11],created_at:binds[12]});
        else if(sql.startsWith('INSERT INTO settings')) db.settings.banner={value:binds[0],mime_type:binds[1]};
        else if(sql.startsWith('DELETE FROM settings')) delete db.settings.banner;
        else if(sql.startsWith('CREATE TABLE')||sql.startsWith('CREATE INDEX')) {}
        else if(sql.startsWith('DELETE FROM attachments WHERE email_id IN')) {}
        else if(sql.startsWith('DELETE FROM attachments WHERE email_id')) db.attachments=db.attachments.filter(a=>a.email_id!==binds[0]);
        else if(sql.startsWith('DELETE FROM emails WHERE received_at')) {}
        else if(sql.startsWith('DELETE FROM emails WHERE id')) db.emails=db.emails.filter(e=>e.id!==binds[0]);
        return {meta:{changes:1}};
      }
    };
    return stmt;
  }
}
