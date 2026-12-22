// The old 003a–003c setup only applies to an empty local database.
// Use the maintained, isolated test runner and never target a hosted project.
import("../scripts/qa/postgres/run.mjs").catch(() => {
  console.error("Define PGBIN y POSTGREST para preparar PostgreSQL de ensayo.")
  process.exitCode = 1
})
