import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { emptyKitchen } from './domain';

const db = new PGlite();
const alice = '11111111-1111-4111-8111-111111111111';
const bob = '22222222-2222-4222-8222-222222222222';
const outsider = '33333333-3333-4333-8333-333333333333';
let household: string;
let code: string;
async function asUser(id: string) {
  await db.exec(
    `reset role; set role authenticated; select set_config('request.jwt.claim.sub','${id}',false);`,
  );
}
beforeAll(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${alice}'),('${bob}'),('${outsider}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid; $$;
    grant usage on schema auth to authenticated,anon;
    grant execute on function auth.uid() to authenticated,anon;
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
    alter table storage.objects enable row level security;
    create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1]; $$;
    grant usage on schema storage to authenticated,anon;
    grant select,insert,update,delete on storage.objects to authenticated,anon;
    create publication supabase_realtime;
  `);
  await db.exec(
    readFileSync(
      new URL('../supabase/migrations/20261222161053_initial_kitchen.sql', import.meta.url),
      'utf8',
    ),
  );
}, 60000);
afterAll(async () => {
  await db.close();
});
describe('Datenbank: echte PostgreSQL-Funktionen und RLS', () => {
  it('legt einen isolierten Haushalt mit leerer Küche an', async () => {
    await asUser(alice);
    const result = await db.query<{ id: string }>(
      "select public.create_household('Testküche','Alice') as id",
    );
    household = result.rows[0].id;
    const rows = await db.query<{ invite_code: string; owner_id: string }>(
      'select * from public.households',
    );
    expect(rows.rows).toHaveLength(1);
    expect(rows.rows[0].owner_id).toBe(alice);
    code = rows.rows[0].invite_code;
  });
  it('zeigt Außenstehenden keine Haushalte, Namen, Rezepte oder Einladungen', async () => {
    await asUser(outsider);
    for (const table of [
      'households',
      'household_members',
      'household_snapshots',
      'kitchen_operations',
    ])
      expect((await db.query(`select * from public.${table}`)).rows).toHaveLength(0);
  });
  it('erlaubt Beitritt über Code ohne vorherigen Zugriff auf den Haushalt', async () => {
    await asUser(bob);
    const result = await db.query<{ id: string }>(
      `select public.join_household('${code}','Bob') as id`,
    );
    expect(result.rows[0].id).toBe(household);
    expect((await db.query('select * from public.household_members')).rows).toHaveLength(2);
  });
  it('verhindert Rollenänderungen und direkte Mitgliedschaftsmanipulation', async () => {
    await asUser(bob);
    await expect(
      db.query("update public.household_members set role='owner' where user_id=$1", [bob]),
    ).rejects.toThrow();
  });
  it('wendet jede Operation höchstens einmal an und erkennt veraltete Versionen', async () => {
    await asUser(alice);
    const kitchen = { ...emptyKitchen(), recipes: [] };
    const op = '44444444-4444-4444-8444-444444444444';
    const commit = () =>
      db.query<{ result: { applied: boolean; version: number } }>(
        'select public.commit_snapshot($1,0,$2::jsonb,$3) as result',
        [household, JSON.stringify(kitchen), op],
      );
    expect((await commit()).rows[0].result).toMatchObject({ applied: true, version: 1 });
    expect((await commit()).rows[0].result).toMatchObject({ applied: true, version: 1 });
    await asUser(bob);
    const conflict = await db.query<{ result: { applied: boolean; version: number } }>(
      "select public.commit_snapshot($1,0,$2::jsonb,'55555555-5555-4555-8555-555555555555') as result",
      [household, JSON.stringify(kitchen)],
    );
    expect(conflict.rows[0].result).toMatchObject({ applied: false, version: 1 });
  });
  it('blockiert den Zugriff auf fremde Küchen und private Bilder', async () => {
    await asUser(alice);
    await db.query("insert into storage.objects(bucket_id,name) values('recipe-images',$1)", [
      `${household}/recipe/image.jpg`,
    ]);
    await asUser(outsider);
    expect((await db.query('select * from storage.objects')).rows).toHaveLength(0);
    await expect(
      db.query('select public.commit_snapshot($1,1,$2::jsonb,gen_random_uuid())', [
        household,
        JSON.stringify(emptyKitchen()),
      ]),
    ).rejects.toThrow();
    await expect(
      db.query("insert into storage.objects(bucket_id,name) values('recipe-images',$1)", [
        `${household}/recipe/other.jpg`,
      ]),
    ).rejects.toThrow();
  });
  it('überträgt die Verwaltung beim Verlassen und sperrt das ehemalige Mitglied aus', async () => {
    await asUser(alice);
    await db.query('select public.leave_household()');
    expect((await db.query('select * from public.households')).rows).toHaveLength(0);
    await asUser(bob);
    const result = await db.query<{ owner_id: string }>('select owner_id from public.households');
    expect(result.rows[0].owner_id).toBe(bob);
  });
  it('bewahrt den letzten Haushalt und seine Daten vor versehentlichem Verlust', async () => {
    await asUser(bob);
    await expect(db.query('select public.leave_household()')).rejects.toThrow(/letzte Person/);
    expect((await db.query('select * from public.households')).rows).toHaveLength(1);
  });
  it('erlaubt unangemeldet weder Datenzugriff noch privilegierte Funktionen', async () => {
    await db.exec("reset role; set role anon; select set_config('request.jwt.claim.sub','',false)");
    await expect(db.query('select * from public.household_snapshots')).rejects.toThrow();
    await expect(db.query("select public.create_household('X','X')")).rejects.toThrow();
    await expect(db.query("select private.join_household('XXX','X')")).rejects.toThrow();
  });
});
