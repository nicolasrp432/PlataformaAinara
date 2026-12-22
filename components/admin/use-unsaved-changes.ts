"use client"

import { useEffect } from "react"

export function useUnsavedChanges(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return
    function confirmExit(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = true
    }
    function confirmLink(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !(event.target instanceof Element)
      )
        return
      const link = event.target.closest("a")
      if (!link || link.target === "_blank" || link.download || link.href === location.href) return
      if (!window.confirm("Hay cambios sin guardar. ¿Salir y descartarlos?")) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    window.addEventListener("beforeunload", confirmExit)
    document.addEventListener("click", confirmLink, true)
    return () => {
      window.removeEventListener("beforeunload", confirmExit)
      document.removeEventListener("click", confirmLink, true)
    }
  }, [dirty])
}
