/**
 * Traducción de los errores de Supabase Auth a mensajes que un usuario pueda
 * accionar. El texto crudo de Supabase llega en inglés y suele describir el
 * fallo técnico, no lo que la persona tiene que hacer a continuación; dejarlo
 * pasar tal cual es la causa más común de un registro abandonado.
 */

export type AuthErrorKind =
  | "invalid_credentials"
  | "email_not_confirmed"
  | "email_taken"
  | "weak_password"
  | "rate_limited"
  | "invalid_email"
  | "email_undeliverable"
  | "signup_closed"
  | "same_password"
  | "session_missing"
  | "network"
  | "unknown"

export interface FriendlyAuthError {
  kind: AuthErrorKind
  message: string
}

export function describeAuthError(error: {
  message?: string
  code?: string
  status?: number
}): FriendlyAuthError {
  const code = error.code ?? ""
  const raw = (error.message ?? "").toLowerCase()

  if (code === "invalid_credentials" || raw.includes("invalid login credentials")) {
    return {
      kind: "invalid_credentials",
      message:
        "El email o la contraseña no coinciden. Revísalos, o restablece tu contraseña si no la recuerdas.",
    }
  }

  if (code === "email_not_confirmed" || raw.includes("email not confirmed")) {
    return {
      kind: "email_not_confirmed",
      message:
        "Tu email todavía no está confirmado. Abre el enlace que te enviamos o pide otro enlace aquí.",
    }
  }

  if (
    code === "user_already_exists" ||
    raw.includes("already registered") ||
    raw.includes("already been registered")
  ) {
    return {
      kind: "email_taken",
      message:
        "Ya existe una cuenta con este email. Inicia sesión, o restablece la contraseña si no la recuerdas.",
    }
  }

  // Antes que la débil: su texto en inglés también dice «password should be».
  if (code === "same_password") {
    return {
      kind: "same_password",
      message: "Esa ya es tu contraseña actual. Elige una distinta.",
    }
  }

  if (code === "weak_password" || raw.includes("password should be")) {
    return {
      kind: "weak_password",
      message: "Esa contraseña es demasiado fácil de adivinar. Usa al menos 8 caracteres y mezcla letras y números.",
    }
  }

  if (code === "email_address_invalid" || raw.includes("invalid format")) {
    return {
      kind: "invalid_email",
      message: "Ese email no parece válido. Revísalo y vuelve a probar.",
    }
  }

  // El servidor de correo no ha aceptado el envío. No depende de quien se registra.
  if (code === "email_address_not_authorized" || raw.includes("error sending")) {
    return {
      kind: "email_undeliverable",
      message: "No hemos podido enviarte el email. Vuelve a probar en unos minutos.",
    }
  }

  if (code === "signup_disabled" || code === "email_provider_disabled") {
    return {
      kind: "signup_closed",
      message: "Ahora mismo no se pueden crear cuentas nuevas. Vuelve a probar más tarde.",
    }
  }

  if (code === "session_not_found" || raw.includes("session missing")) {
    return {
      kind: "session_missing",
      message: "El enlace ha caducado. Pide uno nuevo para continuar.",
    }
  }

  if (
    error.status === 429 ||
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    raw.includes("rate limit") ||
    raw.includes("too many requests")
  ) {
    return {
      kind: "rate_limited",
      message:
        "Demasiados intentos seguidos. Espera un minuto y vuelve a probar.",
    }
  }

  // Safari dice "Load failed" donde Chrome dice "Failed to fetch".
  if (raw.includes("fetch") || raw.includes("network") || raw.includes("load failed")) {
    return {
      kind: "network",
      message:
        "No hemos podido conectar con el servidor. Comprueba tu conexión e inténtalo otra vez.",
    }
  }

  return {
    kind: "unknown",
    message: "Algo no ha salido bien. Inténtalo de nuevo en unos segundos.",
  }
}

/**
 * Con la confirmación por email activada, Supabase no devuelve error al
 * registrar un email que ya existe: responde con una persona sin identidades
 * y no envía ningún correo. Sin esta comprobación se quedaría esperando un
 * enlace que no va a llegar.
 */
export function isExistingAccount(user: { identities?: unknown[] | null } | null): boolean {
  return Array.isArray(user?.identities) && user.identities.length === 0
}

export const MIN_PASSWORD_LENGTH = 8

export type AuthField = "name" | "email" | "password"

/** Revisa el formulario antes de enviarlo, con un mensaje por campo y en español. */
export function checkAuthFields(values: Partial<Record<AuthField, string>>, creating: boolean) {
  const errors: Partial<Record<AuthField, string>> = {}
  if (values.name !== undefined && !values.name.trim()) errors.name = "Escribe tu nombre."
  if (values.email !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim()))
    errors.email = values.email.trim()
      ? "Revisa el email: tiene que ser como tu@email.com."
      : "Escribe tu email."
  if (values.password !== undefined) {
    if (!values.password) errors.password = "Escribe tu contraseña."
    else if (creating && values.password.length < MIN_PASSWORD_LENGTH)
      errors.password = `Usa al menos ${MIN_PASSWORD_LENGTH} caracteres.`
  }
  return errors
}

/** Normaliza el email tal y como lo almacena Supabase: sin espacios y en minúsculas. */
export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase()
}

/**
 * Detecta un `.env` sin rellenar. Sin esto el usuario ve un fallo de red
 * genérico y no sabe que el problema es de configuración, no suyo.
 */
export function supabaseEnvIsPlaceholder(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  return !url || url.includes("placeholder") || url.includes("your-project")
}

export const SUPABASE_ENV_MESSAGE =
  "Entorno local sin configurar: añade tus claves reales de Supabase en .env.local, o prueba en el sitio publicado, donde ya están configuradas."
