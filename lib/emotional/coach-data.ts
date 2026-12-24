import "server-only"
import { createClient } from "@/lib/supabase/server"
import { LIFE_AREAS } from "@/lib/life-wheel"
import { planFrom } from "@/lib/itinerary"
import { isSkill } from "@/lib/practice"
import { readWeeks } from "./weekly-data"
import { weekRange } from "./weeks"
import { getZone } from "@/lib/zone"
import { localDay } from "@/lib/local-day"
import { activeGoal, latestWheel } from "./goal-data"
import { areaSkills } from "./goals"
import { compareMoments } from "./patterns"
import * as choices from "./moments"
import { chooseFocus, coachPace, type Challenge } from "./coach"

export const challengeFields = "id,day,skill,variant,brief,status,updated_at"
export async function readCoach(owner: string, requested: unknown) {
  const time = Date.now(),
    zone = await getZone(),
    range = weekRange("0", time, zone),
    day = localDay(time, zone)
  const db = await createClient()
  const [daily, goal, wheel, weeks, intention] = await Promise.all([
    db
      .from("daily_challenges")
      .select(challengeFields)
      .eq("user_id", owner)
      .gte("day", range.fromDay)
      .lte("day", day)
      .order("day", { ascending: false }),
    activeGoal(owner),
    latestWheel(owner),
    readWeeks(owner, range),
    db
      .from("emotional_records")
      .select("text:payload->>text")
      .eq("user_id", owner)
      .eq("kind", "intention")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])
  const history = (daily.data ?? []) as Challenge[]
  const today = history.find((c) => c.day === day)
  const repeat =
    weeks && compareMoments(weeks.current.moment, weeks.previous.moment, choices).repeatedNeed
  const area = LIFE_AREAS.find((a) => a.key === (goal?.area ?? wheel?.focus))
  const focus = chooseFocus({
    override: isSkill(requested) ? requested : undefined,
    today,
    goal: goal?.skill,
    need: repeat
      ? {
          skill: choices.suggestPractice(repeat.value),
          reason: "Esta semana elegiste «" + repeat.value + "» en " + repeat.count + " registros.",
        }
      : undefined,
    intention: planFrom(intention.data ?? undefined).skill,
    wheel:
      wheel && area
        ? {
            skill: areaSkills[wheel.focus],
            reason: "En tu rueda elegiste cuidar «" + area.label + "».",
          }
        : undefined,
  })
  const practices = weeks ? [...weeks.current.practice, ...weeks.previous.practice] : []
  const pace = coachPace(focus.skill, practices, history)
  return {
    range,
    day,
    history,
    today,
    goal: goal?.skill,
    area: area?.label,
    focus,
    pace,
    dailyError: !!daily.error,
    partial: !weeks || goal === undefined || wheel === undefined || !!intention.error,
  }
}
