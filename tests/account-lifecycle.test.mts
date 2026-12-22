import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PGlite } from "@electric-sql/pglite"

test("Registrar una baja conserva la compra y la preferencia, incluso con reintentos", async () => {
  const db = new PGlite()
  const id = "10000000-0000-4000-8000-000000000001"
  try {
    await db.exec(`
      CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
      CREATE TABLE notifications(user_id uuid, kind text, title text, body text, link text, metadata jsonb);
      CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$
        SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      CREATE TABLE profiles(id uuid PRIMARY KEY, has_lifetime_access boolean, access_status text);
      INSERT INTO profiles VALUES ('${id}', true, 'approved');
      CREATE TABLE deletion_requests(
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid REFERENCES profiles,
        reason text CHECK (reason <> 'fail'), requested_at timestamptz DEFAULT now(),
        status text NOT NULL DEFAULT 'pending'
      );
    `)
    await db.exec(await readFile("migrations/0036_account_preferences.sql", "utf8"))
    await db.exec("SET ROLE authenticated")
    await assert.rejects(db.query("SELECT request_account_deletion()"), { code: "42501" })
    await db.exec(`SET request.jwt.claim.sub = '${id}'`)
    await assert.rejects(db.query("SELECT request_account_deletion('fail')"), { code: "23514" })
    await db.exec("RESET ROLE")
    assert.equal((await db.query("SELECT * FROM deletion_requests")).rows.length, 0)
    await db.exec("UPDATE profiles SET daily_phrase_enabled = false; SET ROLE authenticated")
    const first = await db.query("SELECT request_account_deletion('  cerrar ')")
    assert.deepEqual((await db.query("SELECT request_account_deletion()")).rows, first.rows)
    await db.exec("RESET ROLE")
    assert.deepEqual((await db.query("SELECT reason, status FROM deletion_requests")).rows, [{ reason: "cerrar", status: "pending" }])
    assert.deepEqual((await db.query("SELECT * FROM profiles")).rows, [{ id, has_lifetime_access: true, access_status: "approved", daily_phrase_enabled: false }])
    await db.exec("UPDATE deletion_requests SET status='cancelled'; SET ROLE authenticated")
    assert.notDeepEqual((await db.query("SELECT request_account_deletion()")).rows, first.rows)
    const deliver = "SELECT deliver_daily_phrase('2026-12-20','Un día') AS count"
    await assert.rejects(db.query(deliver), { code: "42501" })
    await db.exec(`RESET ROLE;
      UPDATE profiles SET daily_phrase_enabled = true;
      INSERT INTO profiles(id,daily_phrase_enabled) VALUES(gen_random_uuid(),false),(gen_random_uuid(),true);
      SET ROLE service_role`)
    assert.deepEqual((await db.query(deliver)).rows, [{ count: 1 }])
    assert.deepEqual((await db.query(deliver)).rows, [{ count: 0 }])
    await db.exec("RESET ROLE")
    assert.equal((await db.query("SELECT * FROM notifications")).rows.length, 1)
  } finally { await db.close() }
})
