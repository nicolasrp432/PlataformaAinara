"use client";
import { useState } from "react";
import Link from "next/link";
import { AdminHeader } from "@/components/admin/page-header"
import { CurriculumEditor, type CurriculumModule } from "@/components/admin/curriculum-editor";
export function ModuleManager({
  formations,
}: {
  formations: { id: string; title: string; modules: CurriculumModule[] }[];
}) {
  const [dirty, setDirty] = useState(false);
  const [id, setId] = useState(formations[0]?.id ?? "");
  const formation = formations.find((f) => f.id === id);
  return (
    <div className="space-y-5">
      <AdminHeader title="Módulos" description="Elige una formación y ordena su recorrido." />
      <label className="grid max-w-xl gap-1.5 text-sm font-semibold text-forest">
        Formación
        <select
          className="min-w-0 w-full font-normal"
          value={id}
          onChange={(e) => {
            if (dirty && !confirm("Hay cambios de orden sin guardar. ¿Descartarlos?")) return;
            setDirty(false);
            setId(e.target.value);
          }}
        >
          {formations.map((f) => (
            <option key={f.id} value={f.id}>
              {f.title}
            </option>
          ))}
        </select>
      </label>
      {formation ? (
        <>
          <Link
            href={`/admin/content/formations/${formation.id}`}
            className="inline-flex min-h-11 items-center text-sm font-semibold text-forest underline-offset-4 hover:underline"
          >
            Editar detalles de la formación
          </Link>
          <CurriculumEditor
            key={formation.id}
            onDirtyChange={setDirty}
            formationId={formation.id}
            initialModules={formation.modules}
          />
        </>
      ) : (
        <Link href="/admin/content/formations/new" className="font-semibold text-forest underline underline-offset-4">
          Crear la primera formación
        </Link>
      )}
    </div>
  );
}
