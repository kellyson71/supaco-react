// Cria as tabelas das notificações no banco do Neon (sql/notificacoes.sql).
// Uso: vercel env pull .env.local && node --env-file=.env.local scripts/migrar.mjs
import { readFileSync } from 'node:fs';
import { neon } from '@neondatabase/serverless';

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL ausente (rode vercel env pull .env.local).'); process.exit(1); }
const sql = neon(url);
const text = readFileSync(new URL('../sql/notificacoes.sql', import.meta.url), 'utf8').replace(/--.*$/gm, '');
for (const stmt of text.split(';').map((s) => s.trim()).filter(Boolean)) await sql.query(stmt);
const tabelas = await sql`select table_name from information_schema.tables where table_schema = 'public' order by 1`;
console.log('tabelas:', tabelas.map((t) => t.table_name).join(', '));
