import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveAccessTier, canEnterPlatform, safeRedirectTarget } from '@/lib/access'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = safeRedirectTarget(searchParams.get('next'))

  if (code) {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error && data.user) {
      // Recuperación de contraseña: ir siempre al formulario de reset.
      if (next.startsWith('/reset-password')) {
        return NextResponse.redirect(`${origin}${next}`)
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('access_status, role, has_lifetime_access')
        .eq('id', data.user.id)
        .single()

      const tier = resolveAccessTier({
        role: profile?.role,
        accessStatus: profile?.access_status,
        hasLifetimeAccess: profile?.has_lifetime_access,
      })

      // Confirmar el email da acceso inmediato al nivel gratuito: el usuario
      // entra a la plataforma y ve la primera clase de cada formación. Solo
      // una cuenta suspendida se desvía al aviso correspondiente.
      const destination = canEnterPlatform(tier) ? next : '/pending'
      return NextResponse.redirect(`${origin}${destination}`)
    }
  }

  // Supabase ya ha confirmado el email antes de traer aquí, aunque no se pueda
  // abrir la sesión. Pasa cuando el enlace se abre en otro navegador (el del
  // correo, o el del sistema con Mitra instalada) y siempre que es un enlace
  // reenviado, que llega sin `code`. La cuenta ya vale: solo falta entrar.
  const supabaseError =
    searchParams.get('error_description') ?? searchParams.get('error')
  if (!supabaseError && !next.startsWith('/reset-password')) {
    const login = new URL('/login', origin)
    login.searchParams.set('confirmado', '1')
    if (next !== '/dashboard') login.searchParams.set('redirect', next)
    return NextResponse.redirect(login)
  }

  // Propagar el error real de Supabase (p.ej. otp_expired) si viene en la URL
  const message =
    supabaseError ?? 'No se pudo verificar el enlace. Solicita uno nuevo.'
  return NextResponse.redirect(
    `${origin}/auth/error?error=${encodeURIComponent(message)}`
  )
}
