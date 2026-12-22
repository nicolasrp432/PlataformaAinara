import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { randomBytes } from "node:crypto"
import { once } from "node:events"
import { createServer } from "node:net"
import { setTimeout as sleep } from "node:timers/promises"
import { createClient } from "@supabase/supabase-js"
import { SignJWT } from "jose"

export async function withGateway(socket, test, database = "postgres") {
  assert(["postgres", "mitra_staging"].includes(database))
  assert(process.env.POSTGREST, "Set POSTGREST to a local PostgREST executable")
  const listener = createServer().listen(0, "127.0.0.1")
  await once(listener, "listening")
  const { port } = listener.address()
  const localFetch = globalThis.fetch
  const origin = "http://127.0.0.1:" + port
  const secret = randomBytes(32).toString("hex")
  listener.close()
  await once(listener, "close")
  const gateway = spawn(process.env.POSTGREST, [], {
    cwd: socket,
    env: {
      PATH: process.env.PATH,
      DYLD_LIBRARY_PATH: process.env.MITRA_LIBPQ_DIR ?? process.env.DYLD_LIBRARY_PATH,
      PGRST_DB_URI:
        "postgresql://authenticator@/" + database + "?port=46549&host=" + encodeURIComponent(socket),
      PGRST_DB_ANON_ROLE: "anon",
      PGRST_DB_POOL: "8",
      PGRST_JWT_SECRET: secret,
      PGRST_SERVER_HOST: "127.0.0.1",
      PGRST_SERVER_PORT: String(port),
      PGRST_LOG_LEVEL: "warn",
    },
    stdio: ["ignore", "ignore", "inherit"],
  })
  const closed = once(gateway, "close")
  async function client(sub, role = "authenticated") {
    const token = await new SignJWT({ role, sub })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("5m")
      .sign(new TextEncoder().encode(secret))
    const api = createClient(origin, token, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: {
        fetch: async (url, opts) => {
          const path = new URL(url)
          assert.equal(path.origin, origin)
          if (
            role === "service_role" &&
            opts.method === "POST" &&
            path.pathname.startsWith("/storage/v1/object/upload/sign/public_assets/")
          ) {
            return Response.json({ url: path.pathname.slice("/storage/v1".length) + "?token=qa" })
          }
          assert(path.pathname.startsWith("/rest/v1/"))
          path.pathname = path.pathname.slice("/rest/v1".length)
          const response = await localFetch(path, { ...opts, redirect: "error" })
          if (!response.ok && process.env.QA_DEBUG)
            console.error(path.pathname, await response.clone().text())
          return response
        },
      },
    })
    api.auth.getUser = async () => ({ data: { user: sub ? { id: sub } : null } })
    return api
  }
  try {
    await once(gateway, "spawn")
    for (let i = 0; i < 100; i++) {
      if (gateway.exitCode !== null || gateway.signalCode !== null) throw new Error("PostgREST exited")
      if (
        await fetch(origin + "/", { redirect: "error" })
          .then((r) => r.ok)
          .catch(() => false)
      ) {
        return await test(client)
      }
      await sleep(75)
    }
    throw new Error("PostgREST failed to start")
  } finally {
    gateway.kill("SIGTERM")
    await closed
  }
}
