"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Search, Loader2, User, Star, MessageSquare, X, Sparkles, Lock } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { toast } from "sonner"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getInitials, cn } from "@/lib/utils"
import { startConversationAction } from "@/app/(platform)/messages/actions"

interface SearchResult {
  id: string
  full_name: string | null
  avatar_url: string | null
  level?: number
  xp?: number
  role?: string
  allow_direct_messages?: boolean
}

interface UserSearchProps {
  /** "sidebar": barra completa con atajo ⌘K. "icon": solo lupa, para la barra superior móvil. */
  variant?: "sidebar" | "icon" | "compact"
}

export function UserSearch({ variant = "sidebar" }: UserSearchProps = {}) {
  const router = useRouter()
  const [isOpen, setIsOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [results, setResults] = React.useState<SearchResult[]>([])
  const [isSuggested, setIsSuggested] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(false)
  const [selectedIndex, setSelectedIndex] = React.useState(0)
  const [messagingUserId, setMessagingUserId] = React.useState<string | null>(null)
  
  const inputRef = React.useRef<HTMLInputElement>(null)
  const resultsRef = React.useRef<HTMLDivElement>(null)
  const abortControllerRef = React.useRef<AbortController | null>(null)

  // Atajo de teclado global: ⌘K / Ctrl+K
  // Solo responde la instancia visible según el viewport (sidebar en ≥md, icon en <md),
  // evitando abrir dos modales superpuestos cuando ambos viven montados en el layout.
  React.useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false)
        return
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        const isDesktop = window.matchMedia("(min-width: 768px)").matches
        const handlesShortcut = variant !== "icon" ? isDesktop : !isDesktop
        if (!handlesShortcut) return
        e.preventDefault()
        setIsOpen((open) => !open)
      }
    }
    window.addEventListener("keydown", handleGlobalKeyDown)
    return () => window.removeEventListener("keydown", handleGlobalKeyDown)
  }, [variant, isOpen])

  // Cargar sugerencias iniciales de la comunidad (con cancelación ante cambios rápidos)
  const fetchSuggestions = React.useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true)
    try {
      const res = await fetch("/api/users/search", { signal })
      if (res.ok && !signal?.aborted) {
        const data = await res.json()
        setResults(data.users || [])
        setIsSuggested(true)
        setSelectedIndex(0)
      }
    } catch (err: unknown) {
      if ((err as Error)?.name !== "AbortError") {
        // Silencioso
      }
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false)
      }
    }
  }, [])

  // Auto-focus al abrir y limpieza al cerrar
  React.useEffect(() => {
    if (!isOpen) {
      setQuery("")
      setResults([])
      setMessagingUserId(null)
      abortControllerRef.current?.abort()
      return
    }

    setSelectedIndex(0)
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 80)
    return () => clearTimeout(focusTimer)
  }, [isOpen])

  // Búsqueda con debounce, sugerencias cuando está vacío y cancelación con AbortController
  React.useEffect(() => {
    if (!isOpen) return

    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller

    const trimmed = query.trim()

    if (!trimmed) {
      void fetchSuggestions(controller.signal)
      return () => controller.abort()
    }

    const timer = setTimeout(async () => {
      setIsLoading(true)
      try {
        const res = await fetch(`/api/users/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        })
        if (res.ok && !controller.signal.aborted) {
          const data = await res.json()
          setResults(data.users || [])
          setIsSuggested(false)
          setSelectedIndex(0)
        }
      } catch (err: unknown) {
        if ((err as Error)?.name !== "AbortError") {
          console.error("Error fetching search results:", err)
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }, 250)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query, isOpen, fetchSuggestions])

  // Navegación por teclado en la lista
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      setIsOpen(false)
    } else if (e.key === "ArrowDown") {
      e.preventDefault()
      setSelectedIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setSelectedIndex((prev) => (results.length > 0 ? (prev - 1 + results.length) % results.length : 0))
    } else if (e.key === "Enter") {
      e.preventDefault()
      if (results[selectedIndex]) {
        handleSelectUser(results[selectedIndex].id)
      }
    }
  }

  const handleSelectUser = (userId: string) => {
    setIsOpen(false)
    router.push(`/u/${userId}`)
  }

  // Acción directa: enviar mensaje desde el buscador
  const handleDirectMessage = async (e: React.MouseEvent, user: SearchResult) => {
    e.stopPropagation()

    if (user.allow_direct_messages === false) {
      toast.error("Este usuario no acepta mensajes directos")
      return
    }

    setMessagingUserId(user.id)
    toast.loading("Abriendo conversación...", { id: "search-open-chat" })

    try {
      const result = await startConversationAction(user.id)
      if (result?.error) {
        toast.error(result.error, { id: "search-open-chat" })
        setMessagingUserId(null)
      } else if (result?.conversationId) {
        toast.dismiss("search-open-chat")
        setIsOpen(false)
        router.push(`/messages/${result.conversationId}`)
        router.refresh()
      }
    } catch {
      toast.error("No se pudo iniciar la conversación", { id: "search-open-chat" })
      setMessagingUserId(null)
    }
  }

  const handleClear = () => {
    setQuery("")
    inputRef.current?.focus()
  }

  return (
    <>
      {/* Search trigger button */}
      {variant !== "sidebar" ? (
        <button
          onClick={() => setIsOpen(true)}
          aria-label="Buscar exploradores"
          className={cn(
            "flex h-11 w-11 items-center justify-center rounded-xl transition-colors",
            "text-muted-foreground hover:bg-muted/60 hover:text-foreground active:scale-95"
          )}
        >
          <Search className="h-5 w-5" />
        </button>
      ) : (
        <div className="mx-1 mb-2">
          <button
            onClick={() => setIsOpen(true)}
            className={cn(
              "flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition-all duration-200",
              "bg-secondary border border-border/10 hover:bg-muted/70 hover:border-primary/30",
              "text-muted-foreground hover:text-foreground group shadow-sm active:scale-[0.99]"
            )}
          >
            <div className="flex items-center gap-2.5">
              <Search className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
              <span className="text-xs font-medium">Buscar personas</span>
            </div>
            <kbd className="pointer-events-none hidden select-none rounded border border-border/70 bg-card px-1.5 py-0.5 text-3xs font-mono font-medium text-muted-foreground/80 shadow-xs sm:inline-block">
              ⌘K
            </kbd>
          </button>
        </div>
      )}

      {/* Modal Dialog portal */}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[100] flex items-start justify-center px-4 pt-16 sm:pt-24">
            {/* Backdrop overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-md"
            />

            {/* Dialog panel */}
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Buscar exploradores"
              initial={{ opacity: 0, scale: 0.96, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -8 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              className={cn(
                "relative w-full max-w-lg overflow-hidden rounded-3xl border border-primary/30 bg-card",
                "shadow-2xl shadow-black/25 flex flex-col"
              )}
            >
              {/* Search bar inside dialog — rounded capsule prevents square focus outline */}
              <div className="p-3.5 pb-3 border-b border-border/30">
                <div className="flex items-center gap-2.5 rounded-2xl border border-border/35 bg-secondary/75 px-3.5 py-2 transition-all focus-within:border-primary-strong/60 focus-within:bg-card focus-within:ring-2 focus-within:ring-primary/30">
                  <Search className="h-4 w-4 text-primary-strong shrink-0" aria-hidden="true" />
                  <input
                    ref={inputRef}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleKeyDown}
                    type="text"
                    placeholder="Busca exploradores por nombre..."
                    aria-label="Buscar exploradores por nombre"
                    style={{ outline: "none", boxShadow: "none" }}
                    className="w-full bg-transparent border-0 text-foreground placeholder:text-muted-foreground text-sm py-0.5 outline-none! focus:outline-none! focus-visible:outline-none! focus:ring-0"
                  />
                  {isLoading && (
                    <Loader2 className="h-4 w-4 animate-spin text-primary-strong shrink-0" />
                  )}
                  {query && !isLoading && (
                    <button
                      type="button"
                      onClick={handleClear}
                      aria-label="Limpiar búsqueda"
                      className="flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    aria-label="Cerrar buscador"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Search Results list */}
              <div
                ref={resultsRef}
                className="max-h-[380px] overflow-y-auto p-2.5 space-y-1"
              >
                {/* Categoría o estado */}
                {results.length > 0 && (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 text-3xs font-bold text-muted-foreground tracking-wider uppercase">
                    {isSuggested ? (
                      <>
                        <Sparkles className="h-3 w-3 text-primary-strong" aria-hidden="true" />
                        <span>Exploradores destacados</span>
                      </>
                    ) : (
                      <>
                        <User className="h-3 w-3 text-primary-strong" aria-hidden="true" />
                        <span>Resultados</span>
                      </>
                    )}
                  </div>
                )}

                {query.trim() && !isLoading && results.length === 0 && (
                  <div className="text-center py-10 text-muted-foreground space-y-1.5">
                    <Search className="h-7 w-7 mx-auto opacity-30 text-primary-strong" />
                    <p className="text-sm font-medium text-foreground">Sin resultados</p>
                    <p className="text-xs">Prueba con otro nombre.</p>
                  </div>
                )}

                {results.map((user, index) => {
                  const isSelected = selectedIndex === index
                  const isMessagingThisUser = messagingUserId === user.id
                  const allowsDirectMessages = user.allow_direct_messages !== false

                  return (
                    <div
                      key={user.id}
                      onClick={() => handleSelectUser(user.id)}
                      onMouseEnter={() => setSelectedIndex(index)}
                      className={cn(
                        "group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 rounded-2xl cursor-pointer transition-all duration-150",
                        isSelected
                          ? "bg-primary/15 border border-primary/35 shadow-2xs"
                          : "border border-transparent hover:bg-secondary/80"
                      )}
                    >
                      {/* Avatar e info de usuario */}
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <Avatar className={cn(
                          "h-10 w-10 shrink-0 ring-2 transition-transform duration-200",
                          isSelected ? "ring-primary/60 scale-[1.03]" : "ring-border/20"
                        )}>
                          <AvatarImage src={user.avatar_url ?? undefined} alt={user.full_name ?? undefined} className="object-cover" />
                          <AvatarFallback className="bg-primary/15 text-primary-strong font-semibold text-xs">
                            {getInitials(user.full_name || "?")}
                          </AvatarFallback>
                        </Avatar>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className={cn(
                              "text-sm font-semibold truncate leading-tight",
                              isSelected ? "text-primary-strong" : "text-foreground"
                            )}>
                              {user.full_name || "Miembro de Mitra"}
                            </p>
                            {user.role === "mentor" && (
                              <Badge variant="secondary" className="text-3xs px-2 py-0 bg-primary/20 text-primary-strong border-none font-semibold rounded-full">
                                Mentoría
                              </Badge>
                            )}
                            {user.role === "admin" && (
                              <Badge variant="secondary" className="text-3xs px-2 py-0 bg-primary/20 text-primary-strong border-none font-semibold rounded-full">
                                Admin
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs text-muted-foreground">
                              Nivel {user.level || 1}
                            </span>
                            <span className="text-xs text-muted-foreground/40">·</span>
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <Star className="h-3 w-3 text-primary-strong fill-primary/40" aria-hidden="true" />
                              {(user.xp || 0).toLocaleString("es-ES")} XP
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Botón de acción directa: Enviar Mensaje */}
                      <div className="flex min-w-fit items-center gap-2 justify-self-end">
                        {allowsDirectMessages ? (
                          <Button
                            type="button"
                            size="sm"
                            variant={isSelected ? "default" : "outline"}
                            disabled={isMessagingThisUser}
                            onClick={(e) => handleDirectMessage(e, user)}
                            className={cn(
                              "h-8 px-3 text-xs gap-1.5 rounded-full shadow-2xs transition-all font-medium",
                              isSelected
                                ? "bg-primary text-primary-foreground hover:bg-accent"
                                : "border-border/50 bg-card hover:border-primary/60 hover:bg-primary/10 hover:text-foreground"
                            )}
                            title="Enviar mensaje directo"
                          >
                            {isMessagingThisUser ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <MessageSquare className="h-3.5 w-3.5" />
                            )}
                            <span className="hidden sm:inline">Mensaje</span>
                          </Button>
                        ) : (
                          <span
                            className="flex items-center gap-1 text-3xs text-muted-foreground px-2.5 py-1 rounded-full bg-secondary"
                            title="No acepta mensajes directos"
                          >
                            <Lock className="h-3 w-3" />
                            <span className="hidden sm:inline">Privado</span>
                          </span>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Footer hint */}
              <div className="bg-secondary/60 border-t border-border/30 px-4 py-2.5 flex items-center justify-between text-3xs text-muted-foreground shrink-0">
                <span className="flex items-center gap-1.5">
                  <span className="font-semibold text-foreground/80">↑↓</span>
                  <span>navegar</span>
                  <span className="opacity-40">·</span>
                  <span className="font-semibold text-foreground/80">Enter</span>
                  <span>ver perfil</span>
                </span>
                <span>ESC para cerrar</span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
