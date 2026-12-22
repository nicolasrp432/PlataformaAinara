// Explicit, read-only logical backup. Never invoked by app startup or by staging.
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, renameSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import { inspectArchive } from "./postgres/archive.mjs"

const project = "suseccacxdfozgsxkmxx"
const host = "aws-1-eu-west-1.pooler.supabase.com"
const home = join(homedir(), "Library", "Application Support", "Mitra")
const bin = process.env.PGBIN || join(home, "tools/pg18/bin")
async function backup() {
  let phase = "validación de DATABASE_URL del Session pooler de Mitra"
  try {
    const url = new URL(process.env.DATABASE_URL)
    if (
      !["postgresql:", "postgres:"].includes(url.protocol) ||
      url.hostname !== host ||
      url.username !== "postgres." + project ||
      !url.password ||
      url.port !== "5432" ||
      url.pathname !== "/postgres" ||
      url.hash
    )
      throw new Error()
    const password = decodeURIComponent(url.password)
    if (!password || password.includes("[YOUR-PASSWORD]")) throw new Error()
    process.umask(0o077)
    phase = "preparación de la carpeta privada"
    const base = join(home, "Backups")
    mkdirSync(base, { recursive: true, mode: 0o700 })
    const folder = mkdtempSync(join(base, "postgres-"))
    const file = join(folder, "mitra.dump")
    const temp = file + ".partial"
    phase = "pg_dump de solo lectura (acceso, certificado o permisos)"
    const dump = spawnSync(
      join(bin, "pg_dump"),
      ["--format=custom", "--no-password", "--lock-wait-timeout=5s", "--file", temp],
      {
        env: {
          PATH: process.env.PATH,
          LC_ALL: "C",
          PGHOST: host,
          PGUSER: url.username,
          PGPASSWORD: password,
          PGPORT: "5432",
          PGDATABASE: "postgres",
          PGCONNECT_TIMEOUT: "12",
          PGSSLMODE: "verify-full",
          PGSSLROOTCERT: process.env.DATABASE_SSL_CA || "/etc/ssl/cert.pem",
          PGOPTIONS: "-c default_transaction_read_only=on",
          PGAPPNAME: "mitra-backup",
        },
        stdio: "ignore",
      },
    )
    if (dump.status !== 0) throw new Error()
    phase = "lectura del archivo y verificación de tablas esenciales"
    const hash = await inspectArchive(bin, temp)
    renameSync(temp, file)
    writeFileSync(file + ".sha256", hash + "  mitra.dump\n", { flag: "wx", mode: 0o600 })
    console.log(
      "Archivo PostgreSQL comprobado, pendiente de restauración aislada y copia de objetos Storage.",
      folder,
    )
  } catch {
    console.error("Copia pendiente. Falló la " + phase + ".")
    process.exitCode = 1
  }
}
await backup()
