// Use only with a reviewed archive and a private, disposable database session.
// No user values or database error details should be logged by the caller.
import { execFileSync } from "node:child_process"
import { createHash, randomBytes } from "node:crypto"
import { tmpdir } from "node:os"
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs"
import { join } from "node:path"
import assert from "node:assert/strict"

const schemas = ["auth", "public", "storage", "realtime", "supabase_migrations", "extensions"]
const digest = (value) => createHash("sha256").update(value).digest("hex")

export function prepareRecovery(bin, folder, expectedDigest) {
  const archive = join(folder, "mitra.dump")
  assert.ok(digest(readFileSync(archive)) === expectedDigest)
  const prefix = "mitra_dr_" + randomBytes(6).toString("hex") + "_"
  const run = (args, input) =>
    execFileSync(join(bin, "pg_restore"), [...args, archive], {
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
      input,
      env: { LC_ALL: "C", PATH: process.env.PATH },
      maxBuffer: 64000000,
    })
  const toc = run(["--list"])
    .split("\n")
    .filter((l) => /^\d+; /.test(l))
  const lines = toc.filter((l) =>
    /^\d+; \d+ \d+ (?:(?:TABLE|TABLE ATTACH|TABLE DATA|SEQUENCE|SEQUENCE OWNED BY|SEQUENCE SET|TYPE|DEFAULT|CONSTRAINT|FK CONSTRAINT|INDEX) (?:auth|public|storage|realtime|supabase_migrations|extensions) |FUNCTION realtime (?:to_regrole|filters_hash)\(|(?:ROW SECURITY|POLICY|TRIGGER|VIEW|FUNCTION) public |FUNCTION (?:auth (?:uid|role|jwt|email)|realtime topic|storage (?:foldername|extension|filename))\(|TRIGGER auth users on_auth_user_created )/.test(
      l,
    ),
  )
  const folderTmp = mkdtempSync(join(tmpdir(), "mitra-toc-"))
  let source
  try {
    const list = join(folderTmp, "toc")
    writeFileSync(list, lines.join("\n") + "\n", { mode: 0o600 })
    source = run(["--no-owner", "--no-acl", "--file=-", "-L", list])
  } finally {
    rmSync(folderTmp, { recursive: true, force: true })
  }
  const sql = [
    "BEGIN;",
    "SET LOCAL lock_timeout='3s';",
    "SET LOCAL statement_timeout='60s';",
    "SET LOCAL idle_in_transaction_session_timeout='60s';",
    "SET LOCAL TIME ZONE 'UTC';",
  ]
  for (const name of schemas) {
    sql.push(
      "CREATE SCHEMA " + prefix + name + ";",
      "REVOKE ALL ON SCHEMA " + prefix + name + " FROM PUBLIC, anon, authenticated, service_role;",
    )
  }
  // COPY payloads are opaque. Do not rewrite names, URLs or content inside a row.
  const checks = []
  let copy = null,
    functionBody = null
  const schemaPattern = new RegExp("\\b(" + schemas.join("|") + ")(?=\\.)", "g")
  for (const line of source.split("\n")) {
    if (copy) {
      sql.push(line)
      if (line === "\\.") {
        checks.push(copy)
        copy = null
      } else copy.rows.push(line)
      continue
    }
    if (
      /^SET (statement_timeout|lock_timeout|idle_in_transaction_session_timeout|transaction_timeout) = /.test(
        line,
      )
    )
      continue
    if (/^\\(un)?restrict /.test(line)) continue
    if (!functionBody) functionBody = line.match(/\bAS (\$[a-z_]*\$)\s*$/i)?.[1]
    else if (line.includes(functionBody)) functionBody = null
    if (!functionBody)
      assert(!/^\\|^(?:COMMIT|BEGIN;|END;|CREATE EXTENSION|ALTER DATABASE|DROP )/i.test(line))
    const out = line.replace(schemaPattern, (_, s) => prefix + s)
    if (out.startsWith("COPY ")) {
      const match = out.match(/^COPY ([a-z0-9_]+\.[a-z0-9_]+) (\([a-z0-9_, "]+\)) FROM stdin;$/)
      assert(match && match[1].startsWith(prefix))
      copy = { table: match[1], columns: match[2], rows: [] }
    }
    sql.push(out)
  }
  assert(!copy && checks.length > 0)
  const vault = run(["--data-only", "--schema=vault", "--file=-"])
  assert(/COPY vault.secrets [^\n]+\n\\\.\n/.test(vault))
  assert.equal(toc.filter((l) => l.includes(" TABLE DATA ")).length, checks.length + 1)
  // Compare hashes of sorted COPY rows in memory; no rows reach logs or disk.
  const marker = prefix + "checkpoint"
  sql.push("SELECT '" + marker + "';")
  for (const { table, columns } of checks) {
    sql.push("COPY " + table + " " + columns + " TO STDOUT;", "SELECT '" + marker + "';")
  }
  sql.push(
    "SELECT count(*) FROM pg_constraint WHERE connamespace IN (SELECT oid FROM pg_namespace WHERE left(nspname," +
      prefix.length +
      ")='" +
      prefix +
      "') AND contype IN ('p','f','u','c');",
  )
  sql.push(
    "ROLLBACK;",
    "SELECT count(*) FROM pg_namespace WHERE left(nspname," + prefix.length + ")='" + prefix + "';",
  )
  return {
    prefix,
    sql: sql.join("\n") + "\n",
    verify(output) {
      const groups = output.split(marker + "\n")
      assert.equal(groups.length, checks.length + 2)
      for (const [i, c] of checks.entries()) {
        const content = groups[i + 1]
        const rows = content.length ? content.slice(0, -1).split("\n") : []
        assert.equal(rows.length, c.rows.length)
        assert.ok(
          digest(rows.sort().join("\n")) === digest(c.rows.sort().join("\n")),
          "COPY mismatch in " + c.table.slice(prefix.length),
        )
      }
      const [constraints, remaining] = groups.at(-1).trim().split("\n").map(Number)
      assert.equal(remaining, 0)
      assert(constraints >= lines.filter((l) => l.includes(" CONSTRAINT ")).length)
      return {
        tables: checks.length,
        publicTables: checks.filter((c) => c.table.startsWith(prefix + "public.")).length,
        constraints,
        matched: true,
        remaining,
      }
    },
  }
}
