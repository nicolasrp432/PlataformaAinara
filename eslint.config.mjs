import { FlatCompat } from "@eslint/eslintrc"
import { dirname } from "node:path"
import { fileURLToPath } from "node:url"

const currentDirectory = dirname(fileURLToPath(import.meta.url))
const compat = new FlatCompat({ baseDirectory: currentDirectory })

const config = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "tmp_pg/**",
      "voz y oratoria/**",
      "next-env.d.ts",
      "scripts/qa/**",
      "tests/**",
    ],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
]

export default config
