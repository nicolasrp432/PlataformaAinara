"use client"

import { useEffect } from "react"

// Per-tab storage can survive a full document navigation and a change of user.
export function PrivateDrafts({ userId }: { userId?: string }) {
  useEffect(() => {
    function clearExcept(owner?: string) {
      try {
        for (const key of Object.keys(sessionStorage)) {
          if (key === "taberna_draft" || ["mitra:journal:", "mitra:messages:"].some(prefix =>
            key.startsWith(prefix) && (!owner || !key.startsWith(`${prefix}${owner}:`)))) {
            sessionStorage.removeItem(key)
          }
        }
      } catch { /* Storage is optional in private browsing. */ }
    }
    clearExcept(userId)
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("mitra:session") : null
    if (channel) {
      channel.onmessage = event => {
        if (event.data === "logout") clearExcept()
      }
      if (!userId) channel.postMessage("logout")
    }
    return () => channel?.close()
  }, [userId])
  return null
}
