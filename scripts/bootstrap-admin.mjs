#!/usr/bin/env node
import { randomBytes, createHash, randomUUID } from 'node:crypto';
import { mkdir, writeFile, chmod } from 'node:fs/promises';
import { resolve } from 'node:path';

const name = process.argv[2] || 'Admin';
const id = randomBytes(9).toString('base64url');
const token = `inbox_${id}.${randomBytes(32).toString('base64url')}`;
const hash = createHash('sha256').update(token).digest('hex');
const dir = resolve('.secrets');
await mkdir(dir, { recursive: true, mode: 0o700 });
const tokenPath = resolve(dir, 'admin-token.txt');
const sqlPath = resolve(dir, 'bootstrap-admin.sql');
const esc = s => s.replaceAll("'", "''");
await writeFile(tokenPath, `${token}\n`, { mode: 0o600 });
await writeFile(sqlPath,
  `INSERT INTO api_tokens (id, name, token_hash, scopes, alias_patterns, created_by) VALUES ('${id}', '${esc(name)}', '${hash}', '["admin"]', '["*"]', 'bootstrap');\n`,
  { mode: 0o600 });
await chmod(tokenPath, 0o600); await chmod(sqlPath, 0o600);
console.log(`Admin token written to ${tokenPath} (mode 600).`);
console.log(`Token-hash SQL written to ${sqlPath} (mode 600).`);
console.log('Apply the SQL to remote D1, save the token in a password manager, then delete both files.');
console.log('The token value is not printed to the terminal or logs.');
