import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PGlite } from "@electric-sql/pglite"
import { calendarSlots } from "../lib/mentorship-slots.ts"

test("La agenda respeta bloqueos, solapamientos y la hora repetida en otoño", () => {
  const slots = calendarSlots({
    from: new Date("2026-10-24T00:00:00Z"), to: new Date("2026-10-25T10:00:00Z"),
    now: 0, zone: "Europe/Madrid", duration: 60,
    availability: [6, 0].map(day => ({ day_of_week: day, start_time: "02:00", end_time: "06:00" })),
    blocked: ["2026-10-24"],
    busy: [{ scheduled_at: "2026-10-25T02:30:00Z", duration_minutes: 60 }],
  })
  assert.deepEqual(slots.map(slot => slot.label), ["02:00", "05:00"])
  assert.equal(slots[0].date, "2026-10-25")
})

test("0040 descarta envíos repetidos, rechaza cambios de precio y respeta las reservas previas", async () => {
  const db = new PGlite()
  const sql = (name: string) => readFile(new URL("../migrations/" + name + ".sql", import.meta.url), "utf8")
  const user = "10000000-0000-4000-8000-000000000001"
  const mentor = "20000000-0000-4000-8000-000000000002"
  try {
    await db.exec(`
      CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
      CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '${user}'::uuid $$;
      CREATE FUNCTION public.is_platform_admin() RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
      CREATE TABLE profiles (id uuid PRIMARY KEY, full_name text, role text, access_status text, has_lifetime_access boolean);
      CREATE TABLE mentors (id uuid PRIMARY KEY, user_id uuid, is_active boolean, session_price numeric, session_duration_minutes int);
      CREATE TABLE mentor_availability (mentor_id uuid, day_of_week int, start_time time, end_time time, is_active boolean);
      CREATE TABLE mentor_blocked_dates (mentor_id uuid, blocked_date date);
      CREATE TABLE mentorship_sessions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), mentor_id uuid, user_id uuid,
        scheduled_at timestamptz, duration_minutes int, status text, meeting_link text, notes text,
        user_notes text, payment_reference text, created_at timestamptz DEFAULT now());
      GRANT USAGE ON SCHEMA public,auth TO authenticated;
      GRANT SELECT ON profiles, mentors TO authenticated;
      INSERT INTO profiles VALUES ('${user}', 'Ana', 'student', 'pending', true);
      INSERT INTO mentors VALUES ('${mentor}', null, true, 150, 60);
      INSERT INTO mentor_availability SELECT '${mentor}', day, '09:00', '18:00', true FROM generate_series(0,6) day;
    `)
    await db.exec(await sql("0024_mentorship_bookings"))
    await db.exec(await sql("0040_mentorship_confirmation"))
    await db.exec("SET ROLE authenticated;")
    const request = "SELECT request_mentorship_once(null, 'Mi primera solicitud') AS id"
    assert.deepEqual((await db.query(request)).rows, (await db.query(request)).rows)
    assert.equal((await db.query("SELECT * FROM mentorship_requests")).rows.length, 1)
    const reserve = (price: number, duration: number) => db.query(
      `SELECT * FROM book_mentorship_checked('${mentor}', date_trunc('day',now()) + interval '2 days 10 hours', null, ${price}, ${duration})`,
    )
    await assert.rejects(reserve(120, 60), /Stale booking details/)
    await assert.rejects(reserve(150, 90), /Stale booking details/)
    assert.equal((await db.query("SELECT id FROM mentorship_sessions")).rows.length, 0)
    const bookings = await Promise.allSettled([reserve(150, 60), reserve(150, 60)])
    assert.equal(bookings.filter(result => result.status === "fulfilled").length, 1)
    assert.deepEqual((await db.query("SELECT status FROM mentorship_sessions")).rows, [{ status: "pending" }])
  } finally {
    await db.close()
  }
})
