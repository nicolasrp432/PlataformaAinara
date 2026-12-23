"use client"

import { useEffect } from "react"
import { useUserStore } from "./user-store"

interface HydrateStoreProps {
  xp: number
  level: number
  completedLessons?: string[]
}

export function HydrateStore({ xp, level, completedLessons }: HydrateStoreProps) {
  const { hydrate } = useUserStore()
  const completedKey = completedLessons?.join(",")

  useEffect(() => {
    hydrate({
      xp,
      level,
      ...(completedKey !== undefined
        ? { completedLessons: completedKey ? completedKey.split(",") : [] }
        : {}),
    })
  }, [xp, level, completedKey, hydrate])

  return null
}
