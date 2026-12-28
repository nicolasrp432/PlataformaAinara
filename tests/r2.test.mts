import test from "node:test"
import assert from "node:assert/strict"
import { isUploadToken, presign, r2Config, uploadUrl, videoFile, watchUrl } from "../lib/r2.ts"
import { VSL, isPublicVideo, ownVideo } from "../lib/videos.ts"

const config = { endpoint: "https://cuenta.r2.cloudflarestorage.com", bucket: "mitra", accessKeyId: "id", secretAccessKey: "secreto" }

test("La firma coincide con el ejemplo publicado por AWS para Signature V4", () => {
  const url = presign(
    { endpoint: "https://examplebucket.s3.amazonaws.com", bucket: "", accessKeyId: "AKIAIOSFODNN7EXAMPLE", secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY" },
    { method: "GET", key: "test.txt", expiresIn: 86400, now: new Date("2013-05-24T00:00:00Z"), region: "us-east-1" },
  )
  assert.equal(new URL(url).searchParams.get("X-Amz-Signature"), "aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404")
})

test("El enlace para ver se repite dentro de un tramo y siempre dura al menos seis horas", () => {
  const at = (time: string) => watchUrl(config, "vsl.mp4", Date.parse(time))
  assert.equal(at("2026-12-28T06:00:01Z"), at("2026-12-28T11:59:59Z"))
  assert.notEqual(at("2026-12-28T11:59:59Z"), at("2026-12-28T12:00:00Z"))
  const query = new URL(at("2026-12-28T11:59:59Z")).searchParams
  assert.equal(query.get("X-Amz-Date"), "20261228T060000Z")
  assert.equal(query.get("X-Amz-Expires"), "43200")
})

test("Un enlace para subir fija el tipo de archivo y no contiene la clave secreta", () => {
  const url = uploadUrl(config, "emocional-2.mp4", "video/mp4")
  assert.match(url, /^https:\/\/cuenta\.r2\.cloudflarestorage\.com\/mitra\/emocional-2\.mp4\?/)
  assert.equal(new URL(url).searchParams.get("X-Amz-SignedHeaders"), "content-type;host")
  assert(!url.includes("secreto"))
})

test("Sin las cuatro variables no hay depósito; el nombre sobrante en la dirección se tolera", () => {
  const env = { R2_ENDPOINT: "https://cuenta.r2.cloudflarestorage.com/mitra/", R2_BUCKET: "mitra", R2_ACCESS_KEY_ID: "id", R2_SECRET_ACCESS_KEY: "secreto" }
  assert.deepEqual(r2Config(env), config)
  for (const name of Object.keys(env)) assert.equal(r2Config({ ...env, [name]: " " }), null, name)
})

test("Solo se aceptan nombres de vídeo o subtítulos sin rutas", () => {
  assert.deepEqual(videoFile("emocional-1.mp4"), { id: "emocional-1", type: "mp4", contentType: "video/mp4" })
  assert.equal(videoFile("emocional-1.vtt")?.contentType, "text/vtt")
  for (const bad of ["../x.mp4", "a/b.mp4", "X.mp4", "a.mov", ".mp4", "-a.mp4", "a.mp4.exe", null, 3]) assert.equal(videoFile(bad), null, String(bad))
})

test("La contraseña de publicación tiene que ser larga y exacta", () => {
  const secret = "x".repeat(32)
  assert(isUploadToken(`Bearer ${secret}`, secret))
  for (const [header, value] of [[null, secret], [`Bearer ${secret}x`, secret], [secret, secret], ["Bearer corta", "corta"], ["Bearer ", ""], ["Bearer undefined", undefined]] as const) {
    assert(!isUploadToken(header, value), String(header))
  }
})

test("La portada y las herramientas son públicas; las clases, no", () => {
  for (const id of [VSL.id, "momentos", "comunidad"]) assert(isPublicVideo(id), id)
  for (const id of ["emocional-1", "conocerte-1", "subida-0a1b"]) assert(!isPublicVideo(id), id)
  assert.equal(ownVideo("/videos/subida-0a1b.mp4"), null)
})
