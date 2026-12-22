import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PGlite } from "@electric-sql/pglite"
import { billingOrigin, managesSubscription } from "../lib/pricing.ts"

test("El regreso desde Stripe conserva solo destinos internos conocidos", () => {
  for (const path of ["/taberna", "/learn/curso/clase-2", "/mentorship", "/u/ana", "/quest"]) {
    assert.equal(billingOrigin(path), path)
  }
  for (const path of ["https://example.test", "//example.test", "/api/checkout", "/taberna?next=evil",
    "/billing/success", "/library/../admin", "/learn/%2F/other", null, []]) {
    assert.equal(billingOrigin(path), "/dashboard")
  }
  for (const state of ["active", "trialing", "paused", "past_due", "unpaid", "incomplete"]) {
    assert.ok(managesSubscription(state))
  }
  assert.equal(managesSubscription("canceled"), false)
})

test("0037 conserva las compras, detecta duplicados y reconcilia solo clientes inequívocos", async () => {
  const db = new PGlite()
  const sql = (name: string) => readFile(new URL("../migrations/" + name + ".sql", import.meta.url), "utf8")
  const migration = await sql("0037_billing_contract")
  try {
    await db.exec(`
      CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT null::uuid $$;
      CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$ SELECT 'service_role' $$;
      CREATE TABLE profiles (id uuid PRIMARY KEY);
    `)
    await db.exec(await sql("0004_subscriptions"))
    await db.exec(await sql("0019_lifetime_access"))
    await db.exec(`
      INSERT INTO profiles(id) SELECT md5(i::text)::uuid FROM generate_series(1,5) AS i;
      INSERT INTO subscriptions (user_id, stripe_customer_id) VALUES
        (md5('1')::uuid, 'unique'), (md5('1')::uuid, 'duplicate');
      INSERT INTO one_time_purchases (user_id, stripe_customer_id) VALUES
        (md5('2')::uuid, 'same-user-old'), (md5('2')::uuid, 'same-user-new'),
        (md5('3')::uuid, 'shared'), (md5('4')::uuid, 'shared'), (md5('5')::uuid, 'purchase');
    `)
    await assert.rejects(db.exec(migration), /Reconcile duplicate subscriptions/)
    await db.exec("ROLLBACK; DELETE FROM subscriptions WHERE stripe_customer_id='duplicate';")
    await db.exec(migration)
    await db.exec(migration)
    await db.exec(`
      INSERT INTO subscriptions (user_id, status) VALUES (md5('1')::uuid, 'paused')
      ON CONFLICT (user_id) DO UPDATE SET status = excluded.status;
    `)
    assert.deepEqual((await db.query("SELECT status FROM subscriptions")).rows, [{ status: "paused" }])
    const links = await db.query("SELECT stripe_customer_id FROM profiles WHERE stripe_customer_id IS NOT NULL ORDER BY 1")
    assert.deepEqual(links.rows, [{ stripe_customer_id: "purchase" }, { stripe_customer_id: "unique" }])
    assert.equal((await db.query("SELECT id FROM one_time_purchases")).rows.length, 5)
  } finally {
    await db.close()
  }
})
