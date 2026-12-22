// The session pooler hostname is available under Connect in Supabase Studio.
// Check the single configured connection instead of searching other regions.
const { Client } = require("pg")
const { readFileSync } = require("node:fs")

async function checkDatabase() {
  const uri = process.env.DATABASE_URL
  if (!uri) throw new Error("DATABASE_URL required")
  const url = new URL(uri)
  url.search = ""
  const client = new Client({
    connectionString: url.toString(),
    ssl: { rejectUnauthorized: true, ca: process.env.DATABASE_SSL_CA
      ? readFileSync(process.env.DATABASE_SSL_CA, "utf8") : undefined },
    connectionTimeoutMillis: 10000,
    statement_timeout: 10000,
  })
  try {
    await client.connect()
    await client.query("BEGIN READ ONLY")
    await client.query("SELECT 1")
    await client.query("ROLLBACK")
    console.log("Conexión PostgreSQL verificada.")
  } finally {
    await client.end()
  }
}
checkDatabase().catch((error) => {
  console.error("Revisa DATABASE_URL y el certificado TLS.", error.code ?? "")
  process.exitCode = 1
})
