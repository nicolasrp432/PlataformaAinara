"use client"

import { createContext, useContext, useReducer, useCallback, useMemo, type ReactNode } from "react"

// ── Types ──────────────────────────────────────────────────────────────────

interface UserState {
  xp: number
  level: number
  completedLessons: Set<string>
}

type Action =
  | { type: "HYDRATE"; payload: Omit<UserState, "completedLessons"> & { completedLessons?: string[] } }
  | { type: "ADD_XP"; xp: number; leveledUp: boolean }
  | { type: "MARK_LESSON_COMPLETE"; lessonId: string }

// ── Reducer ────────────────────────────────────────────────────────────────

function reducer(state: UserState, action: Action): UserState {
  switch (action.type) {
    case "HYDRATE":
      return {
        xp: action.payload.xp,
        level: action.payload.level,
        completedLessons:
          action.payload.completedLessons !== undefined
            ? new Set(action.payload.completedLessons)
            : state.completedLessons,
      }
    case "ADD_XP":
      return {
        ...state,
        xp: state.xp + action.xp,
        level: action.leveledUp ? state.level + 1 : state.level,
      }
    case "MARK_LESSON_COMPLETE": {
      const next = new Set(state.completedLessons)
      next.add(action.lessonId)
      return { ...state, completedLessons: next }
    }
    default:
      return state
  }
}

const initialState: UserState = {
  xp: 0,
  level: 1,
  completedLessons: new Set(),
}

// ── Context ────────────────────────────────────────────────────────────────

interface UserStoreContext {
  state: UserState
  hydrate: (data: { xp: number; level: number; completedLessons?: string[] }) => void
  addXP: (xp: number, leveledUp: boolean) => void
  markLessonComplete: (lessonId: string) => void
  isLessonCompleted: (lessonId: string) => boolean
}

const Context = createContext<UserStoreContext | null>(null)

export function UserStoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState)

  const hydrate = useCallback(
    (data: { xp: number; level: number; completedLessons?: string[] }) => {
      dispatch({ type: "HYDRATE", payload: data })
    },
    []
  )

  const addXP = useCallback((xp: number, leveledUp: boolean) => {
    dispatch({ type: "ADD_XP", xp, leveledUp })
  }, [])

  const markLessonComplete = useCallback((lessonId: string) => {
    dispatch({ type: "MARK_LESSON_COMPLETE", lessonId })
  }, [])

  const isLessonCompleted = useCallback(
    (lessonId: string) => state.completedLessons.has(lessonId),
    [state.completedLessons]
  )

  const value = useMemo<UserStoreContext>(
    () => ({ state, hydrate, addXP, markLessonComplete, isLessonCompleted }),
    [state, hydrate, addXP, markLessonComplete, isLessonCompleted]
  )

  return (
    <Context.Provider value={value}>
      {children}
    </Context.Provider>
  )
}

export function useUserStore() {
  const ctx = useContext(Context)
  if (!ctx) throw new Error("useUserStore must be used inside UserStoreProvider")
  return ctx
}
