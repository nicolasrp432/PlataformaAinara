import test from "node:test"
import assert from "node:assert/strict"
import { checkAuthFields, describeAuthError, isExistingAccount } from "../lib/auth-errors.ts"

test("los errores de Supabase se explican en español y nunca salen en crudo", () => {
  for (const [error, kind] of [
    [{ code: "invalid_credentials", message: "Invalid login credentials" }, "invalid_credentials"],
    [{ code: "email_not_confirmed", message: "Email not confirmed" }, "email_not_confirmed"],
    [{ code: "user_already_exists" }, "email_taken"],
    [{ code: "weak_password", message: "Password should be at least 8 characters." }, "weak_password"],
    [{ code: "same_password", message: "New password should be different from the old password." }, "same_password"],
    [{ code: "over_email_send_rate_limit", status: 429 }, "rate_limited"],
    [{ code: "email_address_invalid" }, "invalid_email"],
    [{ code: "unexpected_failure", message: "Error sending confirmation email" }, "email_undeliverable"],
    [{ message: "Load failed" }, "network"],
    [{ message: "Failed to fetch" }, "network"],
    [{ message: "Database error saving new user" }, "unknown"],
    [{}, "unknown"],
  ] as const) {
    const friendly = describeAuthError(error)
    assert.equal(friendly.kind, kind)
    if ("message" in error) assert(!friendly.message.includes(error.message))
  }
})

test("un email ya registrado se reconoce aunque Supabase responda como si fuera nuevo", () => {
  assert.equal(isExistingAccount({ identities: [] }), true)
  assert.equal(isExistingAccount({ identities: [{}] }), false)
  assert.equal(isExistingAccount({}), false)
  assert.equal(isExistingAccount(null), false)
})

test("cada campo tiene su aviso, y la longitud solo se exige al crear la contraseña", () => {
  assert.deepEqual(Object.keys(checkAuthFields({ name: " ", email: "", password: "" }, true)), ["name", "email", "password"])
  assert.deepEqual(checkAuthFields({ name: "Sol", email: "sol@example.test", password: "12345678" }, true), {})
  assert(checkAuthFields({ email: "sol@example" }, false).email)
  assert(checkAuthFields({ password: "1234567" }, true).password)
  assert.deepEqual(checkAuthFields({ email: "sol@example.test", password: "1234567" }, false), {})
})
