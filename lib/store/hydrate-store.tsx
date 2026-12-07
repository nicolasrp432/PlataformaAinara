"use client"

import { useEffect } from "react"
import { useUserStore } from "./user-store"

interface HydrateStoreProps {
  xp: number
  level: number
  streakDays: number
  completedLessons?: string[]
}

export function HydrateStore({ xp, level, streakDays, completedLessons }: HydrateStoreProps) {
  const { hydrate } = useUserStore()
  const completedKey = completedLessons?.join(",")

  useEffect(() => {
    hydrate({
      xp,
      level,
      streakDays,
      ...(completedKey !== undefined
        ? { completedLessons: completedKey ? completedKey.split(",") : [] }
        : {}),
    })
  }, [xp, level, streakDays, completedKey, hydrate])

  return null
}
