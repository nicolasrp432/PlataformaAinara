import { compareOrder } from "@/lib/learning";
import { createClient } from '@/lib/supabase/server';
import { CreateFormationInput, UpdateFormationInput, CreateModuleInput, UpdateModuleInput } from '@/lib/validations/content';

export interface FormationSummary {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  thumbnail_url: string | null;
  difficulty: string;
  duration_minutes: number;
  is_published: boolean;
  is_premium: boolean;
  created_at: string;
  publishedModules: number;
  publishedLessons: number;
  modules_count: number;
  lessons_count: number;
}

/**
 * FORMATIONS
 */
export async function getFormations(
  opts: { limit?: number; offset?: number } = {}
): Promise<FormationSummary[]> {
  const supabase = await createClient();
  let query = supabase
    .from('formations')
    .select(`
      id,title,slug,description,thumbnail_url,difficulty,duration_minutes,is_published,is_premium,created_at,
      modules(is_published,lessons(is_published))
    `)
    .order('created_at', { ascending: false });

  // Paginación opcional (sin args = comportamiento actual: trae todo).
  if (typeof opts.limit === 'number') {
    const from = opts.offset ?? 0;
    query = query.range(from, from + opts.limit - 1);
  }

  const { data, error } = await query;

  if (error) throw new Error(error.message);
  
  return (data ?? []).map(({ modules, ...formation }) => {
    const visible = modules.filter(module => module.is_published && module.lessons.some(lesson => lesson.is_published))
    return {
      ...formation,
      modules_count: modules.length,
      lessons_count: modules.reduce((count, module) => count + module.lessons.length, 0),
      publishedModules: visible.length,
      publishedLessons: visible.reduce((count, module) => count + module.lessons.filter(lesson => lesson.is_published).length, 0),
    }
  })
}

export async function getFormationById(id: string) {
  const supabase = await createClient();
  
  // Both reads are independent: fetch metadata and syllabus together.
  const [formationResult, modulesResult] = await Promise.all([
    supabase.from('formations').select('*').eq('id', id).single(),
    supabase.from('modules').select('id,title,description,formation_id,sort_order,is_published,lessons(id,title,module_id,content_type,sort_order,is_published,duration_seconds,is_free)').eq('formation_id', id).order('sort_order', { ascending: true }),
  ]);
  const { data: formationData, error: formationError } = formationResult;
  if (formationError) {
    if (formationError.code === 'PGRST116') return null;
    throw new Error(formationError.message);
  }
  const { data: modulesData, error: modulesError } = modulesResult;
  if (modulesError) throw new Error(modulesError.message);

  // Sort lessons within each module
  const sortedModules = (modulesData ?? []).sort(compareOrder).map((m) => ({
    ...m,
    lessons: (m.lessons ?? []).sort(compareOrder)
  }));
  
  return { ...formationData, modules: sortedModules };
}

export async function createFormation(input: CreateFormationInput) {
  const supabase = await createClient();
  
  // Si no viene slug, lo generamos del titulo solo para tener un base.
  const payload = { ...input } as typeof input & { slug?: string };
  if (!payload.slug && payload.title) {
    payload.slug = payload.title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }

  const { data, error } = await supabase
    .from('formations')
    .insert(payload)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data;
}

export async function updateFormation(id: string, input: UpdateFormationInput) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('formations')
    .update(input)
    .eq('id', id)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data;
}

export async function deleteFormation(id: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from('formations')
    .delete()
    .eq('id', id);

  if (error) throw new Error(error.message);
  return true;
}

/**
 * MODULES
 */
export async function createModule(input: CreateModuleInput) {
  const supabase = await createClient();
  
  const slug = input.title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") + "-" + Date.now().toString().slice(-4);
  
  const { data, error } = await supabase
    .from('modules')
    .insert({ ...input, slug })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data;
}

export async function updateModule(id: string, input: UpdateModuleInput) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('modules')
    .update(input)
    .eq('id', id)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data;
}

export async function deleteModule(id: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from('modules')
    .delete()
    .eq('id', id);

  if (error) throw new Error(error.message);
  return true;
}
