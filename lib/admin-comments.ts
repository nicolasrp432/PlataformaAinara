import type { SupabaseClient } from "@supabase/supabase-js"

type Filter = {
  search: string
  field: "author" | "content"
  origin: "all" | "lessons" | "community"
  start: number
  size: number
}

interface Reflection {
  id: string
  content: string
  created_at: string
  user_id: string
  lessons: { title: string; module: { formation: { title: string } | null } | null } | null
}

// En algunas instalaciones reflections.user_id apunta a auth.users.
// Consultar los autores por separado funciona también con el esquema de seed.sql.
export async function moderationPage(client: SupabaseClient, filter: Filter) {
  const { field, search, origin, start, size } = filter
  let query = client.from("reflections")
    .select("id,content,created_at,user_id,lessons(title,module:modules(formation:formations(title)))", { count: "exact" })
    .eq("is_public", true)
  if (origin === "lessons") query = query.not("lesson_id", "is", null)
  if (origin === "community") query = query.is("lesson_id", null)
  if (search && field === "content") query = query.ilike("content", `%${search}%`)
  if (search && field === "author") {
    // Filtrar antes de paginar. Acotar la URL de PostgREST sin omitir resultados en silencio.
    const maxAuthors = 100
    const { data, error, count } = await client.from("profiles")
      .select("id", { count: "exact" }).ilike("full_name", `%${search}%`).limit(maxAuthors)
    if (error || !data) throw new Error("No pudimos buscar al autor.", { cause: error })
    if ((count ?? data.length) > data.length) return { refine: true, comments: [], total: 0 }
    if (!data.length) return { refine: false, comments: [], total: 0 }
    query = query.in("user_id", data.map(({ id }) => id))
  }
  const { data, count, error } = await query.order("created_at", { ascending: false })
    .order("id").range(start, start + size - 1).overrideTypes<Reflection[], { merge: false }>()
  if (error || !data) throw new Error("No pudimos consultar los comentarios.", { cause: error })

  const ids = [...new Set(data.map(row => row.user_id).filter(Boolean))]
  const authors = ids.length
    ? await client.from("profiles").select("id,full_name,avatar_url,role").in("id", ids)
    : { data: [], error: null }
  if (authors.error) throw new Error("No pudimos consultar los autores.", { cause: authors.error })
  const profiles = new Map((authors.data ?? []).map(({ id, ...author }) => [id, author]))
  const comments = data.map(row => ({
    ...row,
    profiles: profiles.get(row.user_id) ?? null,
    lessons: row.lessons && {
      title: row.lessons.title,
      module: { formation: { title: row.lessons.module?.formation?.title ?? "Formación" } },
    },
  }))
  return { refine: false, comments, total: count ?? 0 }
}
