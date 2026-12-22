// Private Storage rehearsal. Only per-run encrypted bytes leave the machine.
// Retain neither encryption keys nor object names after the check.
import { createHash, randomBytes, randomUUID, createCipheriv, createDecipheriv } from "node:crypto"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { createClient } from "@supabase/supabase-js"
import assert from "node:assert/strict"

const origin = "https://ofrhvanbsefnshxbjesb.supabase.co"
const digest = (value) => createHash("sha256").update(value).digest("hex")
async function checked(call) {
  const { data, error } = await call
  if (error) throw new Error("Error de Storage " + (Number(error.statusCode) || "sin código"))
  return data
}

export async function verifyStorage(folder, serviceKey, expectedManifestHash) {
  const manifest = readFileSync(join(folder, "storage.sha256"))
  assert.ok(digest(manifest) === expectedManifestHash)
  const files = manifest
    .toString()
    .trim()
    .split("\n")
    .map((line, i) => {
      const data = readFileSync(join(folder, "storage/object-" + (i + 1)))
      const expected = line.slice(0, 64)
      assert.ok(digest(data) === expected)
      return { data, expected }
    })
  const client = createClient(origin, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (url, opts) => {
        const u = new URL(url)
        assert(u.origin === origin && u.pathname.startsWith("/storage/v1/"))
        return fetch(u, { ...opts, redirect: "error", signal: AbortSignal.timeout(30000) })
      },
    },
  })
  const id = "mitra-dr-" + randomUUID()
  const bucket = client.storage.from(id)
  const paths = []
  const key = randomBytes(32)
  let created = false
  try {
    await checked(client.storage.createBucket(id, { public: false }))
    created = true
    assert.equal((await checked(client.storage.getBucket(id))).public, false)
    for (const { data, expected } of files) {
      const path = randomUUID() + ".bin"
      const iv = randomBytes(12)
      const encrypt = createCipheriv("aes-256-gcm", key, iv)
      const ciphertext = Buffer.concat([encrypt.update(data), encrypt.final()])
      paths.push(path)
      await checked(
        bucket.upload(path, ciphertext, { contentType: "application/octet-stream", upsert: false }),
      )
      const blob = await checked(bucket.download(path))
      const decrypt = createDecipheriv("aes-256-gcm", key, iv)
      decrypt.setAuthTag(encrypt.getAuthTag())
      const recovered = Buffer.concat([
        decrypt.update(Buffer.from(await blob.arrayBuffer())),
        decrypt.final(),
      ])
      assert.ok(digest(recovered) === expected)
    }
  } finally {
    key.fill(0)
    if (created) {
      try {
        if (paths.length) await checked(bucket.remove(paths))
        assert.equal((await checked(bucket.list())).length, 0)
        await checked(client.storage.deleteBucket(id))
        const result = await client.storage.getBucket(id)
        assert.ok(
          result.error && [400, 404].includes(Number(result.error.statusCode ?? result.error.status)),
        )
      } catch {
        console.error("Revisar la limpieza del depósito temporal", id)
        throw Error("No se pudo confirmar la limpieza de Storage")
      }
    }
  }
  return { objects: files.length, matched: true, removed: true }
}
