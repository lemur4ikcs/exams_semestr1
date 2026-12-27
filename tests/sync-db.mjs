// Local PostgreSQL with the same migrations as Supabase. Only Auth is simulated.
import { PGlite } from '@electric-sql/pglite';
import { readFile, readdir } from 'node:fs/promises';

export async function makeSyncDb() {
  const db = new PGlite();
  const folder = new URL('../supabase/migrations/', import.meta.url);
  const files = (await readdir(folder)).filter(f => f.endsWith('.sql')).sort();
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql as
      $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
    grant usage on schema auth to authenticated;
  `);
  for (const file of files) await db.exec(await readFile(new URL(file, folder), 'utf8'));
  return {
    close: () => db.close(),
    async fingerprint() {
      return db.transaction(async tx => {
        await tx.exec('set local role anon');
        const res = await tx.query('select public.exam_sync_contract_v1() as signature');
        return res.rows[0].signature;
      });
    },
    async sync(uid, changes, owner = uid) {
      return db.transaction(async tx => {
        await tx.query('insert into auth.users(id) values ($1) on conflict do nothing', [uid]);
        await tx.exec('set local role authenticated');
        await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
        const res = await tx.query('select public.exam_sync_v1($1, $2) as doc', [owner, JSON.stringify(changes)]);
        return res.rows[0].doc;
      });
    }
  };
}
