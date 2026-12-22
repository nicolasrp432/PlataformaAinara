import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { createReadStream } from "node:fs"
import { join } from "node:path"

// Check the table of contents and decompress the whole archive without executing SQL.
export async function inspectArchive(bin, file) {
  const cmd = join(bin, "pg_restore")
  const options = { env: { PATH: process.env.PATH, LC_ALL: "C" }, stdio: ["ignore", "pipe", "pipe"] }
  const toc = execFileSync(cmd, ["--list", file], { ...options, encoding: "utf8", maxBuffer: 16777216 })
  for (const [schema, table] of [
    ["public", "profiles"],
    ["public", "formations"],
    ["auth", "users"],
    ["storage", "objects"],
  ]) {
    if (!toc.includes(" TABLE DATA " + schema + " " + table + " "))
      throw new Error("Faltan tablas en el archivo.")
  }
  execFileSync(cmd, ["--file=/dev/null", file], options)
  const hash = createHash("sha256")
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  return hash.digest("hex")
}
