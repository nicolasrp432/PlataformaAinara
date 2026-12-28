import { createHash, createHmac, timingSafeEqual } from "node:crypto"

/**
 * Vídeos en un depósito PRIVADO de Cloudflare R2. Nadie puede abrir un archivo
 * por su nombre: el servidor firma un enlace que caduca (AWS Signature V4).
 * Solo servidor: usa la clave secreta.
 */
export interface R2Config { endpoint: string; bucket: string; accessKeyId: string; secretAccessKey: string }

export function r2Config(env: Record<string, string | undefined> = process.env): R2Config | null {
  const endpoint = env.R2_ENDPOINT?.trim().replace(/\/+$/, "")
  const bucket = env.R2_BUCKET?.trim()
  const accessKeyId = env.R2_ACCESS_KEY_ID?.trim()
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY?.trim()
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return null
  // El panel de Cloudflare copia a veces la dirección con el depósito al final.
  return { endpoint: endpoint.replace(new RegExp(`/${bucket}$`), ""), bucket, accessKeyId, secretAccessKey }
}

const HOUR = 3600
const encode = (value: string) =>
  encodeURIComponent(value).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase())
const hmac = (key: string | Buffer, value: string) => createHmac("sha256", key).update(value).digest()

export function presign(config: R2Config, options: {
  method: "GET" | "PUT"
  key: string
  expiresIn: number
  now?: Date
  /** Al subir: el navegador tiene que mandar exactamente este tipo. */
  contentType?: string
  region?: string
}) {
  const { method, key, expiresIn, now = new Date(), contentType, region = "auto" } = options
  const { host, pathname } = new URL(config.endpoint)
  const path = `${pathname.replace(/\/$/, "")}/${[config.bucket, ...key.split("/")].filter(Boolean).map(encode).join("/")}`
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, "")
  const scope = `${stamp.slice(0, 8)}/${region}/s3/aws4_request`
  const headers: [string, string][] = contentType ? [["content-type", contentType], ["host", host]] : [["host", host]]
  const signedHeaders = headers.map(([name]) => name).join(";")
  const query = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${config.accessKeyId}/${scope}`],
    ["X-Amz-Date", stamp],
    ["X-Amz-Expires", String(expiresIn)],
    ["X-Amz-SignedHeaders", signedHeaders],
  ].map(([name, value]) => `${name}=${encode(value)}`).join("&")
  const canonical = [method, path, query, ...headers.map(([name, value]) => `${name}:${value}`), "", signedHeaders, "UNSIGNED-PAYLOAD"].join("\n")
  const toSign = ["AWS4-HMAC-SHA256", stamp, scope, createHash("sha256").update(canonical).digest("hex")].join("\n")
  const signingKey = [region, "s3", "aws4_request"].reduce(hmac, hmac("AWS4" + config.secretAccessKey, stamp.slice(0, 8)))
  return `${new URL(config.endpoint).protocol}//${host}${path}?${query}&X-Amz-Signature=${createHmac("sha256", signingKey).update(toSign).digest("hex")}`
}

/**
 * Enlace para ver. Se firma con la hora redondeada a tramos de 6 h: durante un
 * tramo es el mismo enlace y el navegador reaprovecha lo descargado. Vale
 * siempre entre 6 y 12 h, más que cualquier clase con pausas.
 */
export function watchUrl(config: R2Config, key: string, now = Date.now()) {
  const slot = 6 * HOUR * 1000
  return presign(config, { method: "GET", key, expiresIn: 12 * HOUR, now: new Date(Math.floor(now / slot) * slot) })
}

export const uploadUrl = (config: R2Config, key: string, contentType: string) =>
  presign(config, { method: "PUT", key, contentType, expiresIn: HOUR })

/** Permiso del script de producción para publicar vídeos sin una sesión de administración. */
export function isUploadToken(header: string | null, secret = process.env.VIDEO_UPLOAD_TOKEN) {
  // Un secreto corto sería adivinable: sin 32 caracteres, la vía queda cerrada.
  if (!header || !secret || secret.trim().length < 32) return false
  const digest = (value: string) => createHash("sha256").update(value).digest()
  return timingSafeEqual(digest(header), digest(`Bearer ${secret.trim()}`))
}

export const VIDEO_TYPES = { mp4: "video/mp4", vtt: "text/vtt" } as const

/** «emocional-2.mp4» → sus partes. Cualquier otra cosa, null. */
export function videoFile(name: unknown) {
  const match = typeof name === "string" && name.match(/^([a-z0-9]+(?:-[a-z0-9]+)*)\.(mp4|vtt)$/)
  if (!match || name.length > 120) return null
  const type = match[2] as keyof typeof VIDEO_TYPES
  return { id: match[1], type, contentType: VIDEO_TYPES[type] }
}
