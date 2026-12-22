import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PGlite } from "@electric-sql/pglite"
import { cursorOf, mergeMessages } from "../components/messages/message-list.ts"

test("pending, realtime and polling merge by ID without dropping sub-millisecond ordering", () => {
  const start = "2026-10-10T01:12:34."
  const sender = {id:"z", created_at:start+"123001Z", body:"pendiente"}
  const received = {id:"a",created_at:start+"123999+00:00",body:"otra"}
  const saved = {...sender,created_at:start+"123002+00:00",body:"guardado"}
  const first = mergeMessages([sender],[received,saved])
  assert.deepEqual(mergeMessages(first,[saved,received]),[saved,received])
  assert.deepEqual(cursorOf(first[0]),{id:"z",created_at:saved.created_at})
})

test("inbox paging, previous message search, account isolation and unread reconciliation", async () => {
  const db = new PGlite()
  const migration = await readFile(new URL("../migrations/0038_messaging_pages.sql", import.meta.url), "utf8")
  const own = "10000000-0000-4000-8000-000000000001"
  const other = "10000000-0000-4000-8000-000000000002"
  const outsider = "10000000-0000-4000-8000-000000000003"
  try {
    await db.exec(`
      CREATE ROLE authenticated;
      CREATE ROLE anon;
      CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT current_setting('request.id')::uuid$$;
      CREATE TABLE member_profiles(id uuid,full_name text,avatar_url text);
      CREATE TABLE conversations(id uuid PRIMARY KEY,last_message_at timestamptz);
      CREATE TABLE conversation_participants(conversation_id uuid,user_id uuid,last_read_at timestamptz);
      CREATE TABLE messages(id uuid DEFAULT gen_random_uuid(),conversation_id uuid,sender_id uuid,body text,created_at timestamptz);
      INSERT INTO member_profiles VALUES ('${other}','Ada',NULL);
      INSERT INTO conversations SELECT gen_random_uuid(), now() - n * interval '1 minute' FROM generate_series(1,63) AS n;
      INSERT INTO conversation_participants SELECT id,'${own}',NULL FROM conversations;
      INSERT INTO conversation_participants SELECT id,'${other}',NULL FROM conversations;
      INSERT INTO messages(conversation_id,sender_id,body,created_at)
        SELECT id,'${other}','Dos palabras',last_message_at FROM conversations;
      INSERT INTO messages(conversation_id,sender_id,body,created_at)
        SELECT id,'${own}','Secreto del hilo',last_message_at - interval '1 day' FROM conversations LIMIT 1;
      GRANT USAGE ON SCHEMA auth TO authenticated;
      GRANT SELECT ON ALL TABLES IN SCHEMA public TO authenticated;
      GRANT UPDATE(last_read_at) ON conversation_participants TO authenticated;
    `)
    await db.exec(migration)
    await db.exec(migration)
    await db.exec(`SET ROLE authenticated; SET request.id = '${own}'`)
    const page = async (q:string, offset:number) =>
      (await db.query<{conversation_id:string;body:string}>("SELECT * FROM mitra_inbox_page($1,$2)",[q,offset])).rows
    const unread = async () => Number((await db.query<{n:number}>("SELECT mitra_unread_messages() AS n")).rows[0].n)
    const first = await page("",0)
    const next = await page("",30)
    assert.equal(first.length,31)
    assert.equal(first[30].conversation_id,next[0].conversation_id)
    assert.equal((await page("ada",60)).length,3)
    assert.equal((await page("secreto",0)).length,1)
    assert.equal((await page("%",0)).length,0)
    assert.equal(await unread(),63)
    await db.exec(`UPDATE conversation_participants SET last_read_at=now() WHERE user_id='${own}'`)
    assert.equal(await unread(),0)
    await db.exec(`SET request.id='${other}'`)
    assert.equal(await unread(),1)
    await db.exec(`SET request.id='${outsider}'`)
    assert.equal(await unread(),0)
    assert.equal((await page("secreto",0)).length,0)
  } finally { await db.close() }
})
