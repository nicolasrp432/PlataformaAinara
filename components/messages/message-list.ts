export interface TimedMessage {
  created_at: string
  id: string
}

// PostgreSQL preserves fractional seconds beyond JS Date's millisecond precision.
function timestamp(value: string) {
  const subMs = (value.match(/\.(\d+)/)?.[1] ?? "").padEnd(6, "0").slice(3, 6)
  return Date.parse(value) * 1000 + Number(subMs)
}

export function mergeMessages<T extends TimedMessage>(current: T[], received: T[]): T[] {
  const byId = new Map(current.map(message => [message.id, message]))
  for (const message of received) byId.set(message.id, message)
  return [...byId.values()].sort((a, b) => timestamp(a.created_at) - timestamp(b.created_at) || a.id.localeCompare(b.id))
}

export function cursorOf(message: TimedMessage) {
  return { created_at: message.created_at, id: message.id }
}
