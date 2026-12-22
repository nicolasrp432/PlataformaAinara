import test from "node:test"
import assert from "node:assert/strict"
import { createTusUploadUrl } from "../lib/cloudflare-stream.ts"

test("TUS reserves the exact byte length and preserves multilingual metadata before uploading", async (t) => {
  const keys = ["CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_API_TOKEN"]
  const previous = keys.map(key => process.env[key])
  t.after(() => {
    keys.forEach((key, index) => {
      if (previous[index] === undefined) delete process.env[key]
      else process.env[key] = previous[index]
    })
  })
  for (const key of keys) process.env[key] = "synthetic"
  const request = t.mock.method(globalThis, "fetch", async (_input: string, init: RequestInit) => {
    const headers = new Headers(init.headers)
    assert.equal(init.method, "POST")
    assert.equal(headers.get("Upload-Length"), "15728640")
    assert.equal(headers.get("Tus-Resumable"), "1.0.0")
    const metadata = Object.fromEntries((headers.get("Upload-Metadata") ?? "").split(",").map(part => {
      const [key, value] = part.trim().split(" ")
      return [key, Buffer.from(value, "base64").toString("utf8")]
    }))
    assert.equal(metadata.name, "Gratitud · otoño 🌿.mp4")
    assert.equal(metadata.maxDurationSeconds, "90")
    assert.equal(metadata.authorId, "own")
    return new Response(null, { status: 201, headers: {
      Location: "https://example.test/tus/upload", "stream-media-id": "video-id",
    } })
  })
  await assert.rejects(createTusUploadUrl("empty", {size:0}))
  await assert.rejects(createTusUploadUrl("invalid", {size:123.5}))
  const result = await createTusUploadUrl("Gratitud · otoño 🌿.mp4", {
    size: 15728640, maxDurationSeconds: 90, meta: { authorId: "own" },
  })
  assert.equal(request.mock.callCount(), 1)
  assert.deepEqual(result, {uid:"video-id", uploadUrl:"https://example.test/tus/upload"})
})
