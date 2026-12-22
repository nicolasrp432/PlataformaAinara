"use client"

import { useState } from "react"
import { motion, useReducedMotion } from "framer-motion"
import {
  ArrowUp,
  BookOpen,
  Check,
  Compass,
  FileDown,
  LockKeyhole,
  Moon,
  NotebookPen,
  Sparkles,
  Sun,
} from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Slider } from "@/components/ui/slider"
import { WheelChart } from "@/components/life-wheel/wheel-chart"
import { BrandMark } from "@/components/ui/brand"
import { INITIAL_SCORES, LIFE_AREAS } from "@/lib/life-wheel"
import { SpotlightCard } from "./spotlight-card"
import styles from "./sales.module.css"

const MOODS = [
  { label: "Radiante", prompt: "¿Qué ha sostenido hoy tu energía y cómo puedes agradecértelo?" },
  { label: "En calma", prompt: "¿Qué pequeño paso me haría sentir más cerca de mí esta semana?" },
  { label: "Neutral", prompt: "Si escucharas tu cuerpo un minuto, ¿qué te pediría ahora mismo?" },
  { label: "Nublado", prompt: "¿Qué peso puedes soltar hoy sin resolverlo todo de golpe?" },
  { label: "Tormenta", prompt: "¿Qué límite o apoyo necesitas nombrar antes de que termine el día?" },
] as const

const BIG_THREE_DATA = {
  sol: {
    title: "Sol en Escorpio",
    symbol: "☉",
    degree: "24° 15'",
    area: "Casa VIII · Transformación",
    role: "Identidad y núcleo vital",
    question:
      "¿Qué verdades profundas necesitas reconocer para dar el siguiente paso?",
    description:
      "Capacidad de introspección, deseo de ir a la raíz de las cosas y fortaleza para regenerarte tras los cambios.",
  },
  luna: {
    title: "Luna en Piscis",
    symbol: "☽",
    degree: "12° 40'",
    area: "Casa XII · Espacio interior",
    role: "Mundo emocional y descanso",
    question:
      "¿Qué espacio de silencio o creatividad te permite recargar hoy tu energía?",
    description:
      "Sensibilidad intuitiva, empatía profunda y necesidad de momentos de retiro para procesar lo vivido.",
  },
  ascendente: {
    title: "Ascendente en Tauro",
    symbol: "⇡",
    degree: "08° 22'",
    area: "Casa I · Presencia",
    role: "Mirada y ritmo en la vida",
    question:
      "¿Cómo puedes construir hábitos sostenibles sin exigirte ritmos que no te pertenecen?",
    description:
      "Búsqueda de calma, disfrute sensorial y construcción paso a paso con bases firmes.",
  },
} as const

function NatalWheelSvg({
  activePoint,
}: {
  activePoint: "sol" | "luna" | "ascendente"
}) {
  const points = {
    sol: { angle: 220, r: 76 },
    luna: { angle: 330, r: 76 },
    ascendente: { angle: 180, r: 88 },
  }

  const toCoords = (deg: number, rad: number) => {
    const rads = ((deg - 90) * Math.PI) / 180
    return { x: 100 + Math.cos(rads) * rad, y: 100 + Math.sin(rads) * rad }
  }

  const solPos = toCoords(points.sol.angle, points.sol.r)
  const lunaPos = toCoords(points.luna.angle, points.luna.r)
  const ascPos = toCoords(points.ascendente.angle, points.ascendente.r)
  const signs = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"]

  return (
    <div className="relative flex items-center justify-center">
      <svg
        viewBox="0 0 200 200"
        className="h-52 w-52 sm:h-60 sm:w-60 select-none drop-shadow-sm"
        role="img"
        aria-label="Rueda astrológica de ejemplo con Sol, Luna y Ascendente"
      >
        <circle cx="100" cy="100" r="95" fill="#FAF6EE" stroke="#B8902E" strokeWidth="1.5" />
        <circle cx="100" cy="100" r="82" fill="none" stroke="#D8CFBE" strokeWidth="1" strokeDasharray="2 2" />
        <circle cx="100" cy="100" r="62" fill="#FFFDF8" stroke="#D8CFBE" strokeWidth="1" />
        <circle cx="100" cy="100" r="28" fill="#F4EDE0" stroke="#B8902E" strokeWidth="1.2" />

        {Array.from({ length: 12 }).map((_, i) => {
          const { x, y } = toCoords(i * 30, 95)
          return (
            <line
              key={i}
              x1="100"
              y1="100"
              x2={x}
              y2={y}
              stroke="#E8E0D2"
              strokeWidth={i % 3 === 0 ? "1.4" : "0.75"}
            />
          )
        })}

        {signs.map((sign, i) => {
          const { x, y } = toCoords(i * 30 + 15, 88)
          return (
            <text
              key={sign}
              x={x}
              y={y}
              fontSize="8.5"
              fill="#6C6A61"
              textAnchor="middle"
              dominantBaseline="middle"
              className="font-serif"
            >
              {sign}
            </text>
          )
        })}

        <line x1={solPos.x} y1={solPos.y} x2={lunaPos.x} y2={lunaPos.y} stroke="#F6D25C" strokeWidth="1.4" opacity="0.9" />
        <line x1={solPos.x} y1={solPos.y} x2={ascPos.x} y2={ascPos.y} stroke="#236C58" strokeWidth="1" opacity="0.45" />

        <g className="transition-all duration-300">
          <circle
            cx={solPos.x}
            cy={solPos.y}
            r={activePoint === "sol" ? "9.5" : "6.5"}
            fill={activePoint === "sol" ? "#F6D25C" : "#E5B942"}
            stroke="#123F39"
            strokeWidth="1.5"
          />
          <text x={solPos.x} y={solPos.y} fontSize={activePoint === "sol" ? "8" : "7"} fontWeight="bold" fill="#123F39" textAnchor="middle" dominantBaseline="middle">
            ☉
          </text>
        </g>

        <g className="transition-all duration-300">
          <circle
            cx={lunaPos.x}
            cy={lunaPos.y}
            r={activePoint === "luna" ? "9.5" : "6.5"}
            fill={activePoint === "luna" ? "#FFE885" : "#D4C7B0"}
            stroke="#123F39"
            strokeWidth="1.5"
          />
          <text x={lunaPos.x} y={lunaPos.y} fontSize={activePoint === "luna" ? "8" : "7"} fontWeight="bold" fill="#123F39" textAnchor="middle" dominantBaseline="middle">
            ☽
          </text>
        </g>

        <g className="transition-all duration-300">
          <circle
            cx={ascPos.x}
            cy={ascPos.y}
            r={activePoint === "ascendente" ? "9.5" : "6.5"}
            fill={activePoint === "ascendente" ? "#123F39" : "#6D7A74"}
            stroke="#FFFDF8"
            strokeWidth="1.5"
          />
          <text x={ascPos.x} y={ascPos.y} fontSize={activePoint === "ascendente" ? "8" : "7"} fontWeight="bold" fill="#FFFDF8" textAnchor="middle" dominantBaseline="middle">
            ⇡
          </text>
        </g>

        <circle cx="100" cy="100" r="12" fill="#123F39" />
        <circle cx="100" cy="100" r="3" fill="#F6D25C" />
      </svg>
    </div>
  )
}

const TAB_ITEMS = [
  { value: "diario", label: "Mi diario", icon: NotebookPen },
  { value: "rueda", label: "Rueda de la vida", icon: Compass },
  { value: "carta", label: "Carta natal", icon: Sparkles },
  { value: "camino", label: "Mi aprendizaje", icon: BookOpen },
] as const

export function ExperiencePreview() {
  const [activeTab, setActiveTab] = useState<string>("rueda")
  const [selectedMood, setSelectedMood] = useState<number>(1)
  const [scores, setScores] = useState({ ...INITIAL_SCORES })
  const [activePoint, setActivePoint] = useState<"sol" | "luna" | "ascendente">("sol")
  const reduced = useReducedMotion()

  const currentPoint = BIG_THREE_DATA[activePoint]
  const scoreValues = Object.values(scores)
  const averageScore = (
    scoreValues.reduce((sum, val) => sum + val, 0) / scoreValues.length
  ).toFixed(1)

  return (
    <div>
      {/* Elevated Framer Workspace Window */}
      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className={styles.workspaceWindow}
        data-gsap="reveal"
      >
        <div className={styles.workspaceChrome}>
          <div className="flex items-center gap-3">
            <BrandMark size="sm" />
            <span className="font-display text-lg font-medium text-[#123F39]">
              Tu espacio en Mitra
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B8902E]/35 bg-[#FFFDF9]/90 px-3.5 py-1.5 text-xs font-semibold text-[#7A5F0C]">
            <LockKeyhole size={13} aria-hidden="true" />
            Personal y privado
          </span>
        </div>

        {/* Animated Framer-style pill tabs */}
        <div className="border-b border-[#123F39]/10 bg-[#FFFDF9] px-4 py-3 sm:px-6">
          <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1.5 bg-transparent p-0">
            {TAB_ITEMS.map(({ value, label, icon: Icon }) => {
              const isActive = activeTab === value
              return (
                <TabsTrigger
                  key={value}
                  value={value}
                  className="relative inline-flex min-h-10 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-[#4D5E57] transition-colors data-[state=active]:bg-transparent data-[state=active]:text-white data-[state=active]:shadow-none"
                >
                  {isActive && (
                    <motion.span
                      layoutId="mitra-preview-tab-pill"
                      transition={
                        reduced
                          ? { duration: 0.01 }
                          : { type: "spring", stiffness: 380, damping: 32 }
                      }
                      className="absolute inset-0 rounded-full bg-[#123F39]"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-2">
                    <Icon size={15} aria-hidden="true" />
                    {label}
                  </span>
                </TabsTrigger>
              )
            })}
          </TabsList>
        </div>

        {/* TAB 1: Diario */}
        <TabsContent value="diario" className="m-0 p-6 sm:p-9">
          <p className={styles.eyebrow}>Volver a ti · Cada día</p>
          <h3 className="mt-2 font-display text-2xl font-medium text-[#123F39] sm:text-3xl">
            Un lugar para escucharte.
          </h3>
          <p className="mt-2 text-sm text-[#4D5E57]">
            Elige tu clima emocional del momento y observa cómo cambia la pregunta guía:
          </p>
          <div className="my-6 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {MOODS.map((mood, index) => {
              const active = index === selectedMood
              return (
                <button
                  key={mood.label}
                  type="button"
                  onClick={() => setSelectedMood(index)}
                  aria-pressed={active}
                  className={`min-h-11 rounded-2xl border px-3 py-2.5 text-center text-sm font-medium transition-all cursor-pointer ${
                    active
                      ? "border-[#123F39] bg-[#123F39] text-white shadow-sm"
                      : "border-[#123F39]/15 bg-[#FBF9F2] text-[#123F39] hover:border-[#B8902E]"
                  }`}
                >
                  {mood.label}
                </button>
              )
            })}
          </div>
          <blockquote className="rounded-2xl border border-[#B8902E]/30 bg-[#FBF9F2] p-6 font-display text-xl leading-relaxed text-[#123F39] sm:text-2xl">
            «{MOODS[selectedMood].prompt}»
          </blockquote>
          <p className="mt-5 text-sm text-[#4D5E57]">
            Registra tu clima emocional, escribe con preguntas guía y vuelve a tu historial privado para detectar patrones semanales.
          </p>
        </TabsContent>

        {/* TAB 2: Rueda de la vida */}
        <TabsContent value="rueda" className="m-0 p-6 sm:p-9">
          <div className="grid items-center gap-8 lg:grid-cols-[1fr_1.05fr]">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className={styles.eyebrow}>Tu momento presente</p>
                <span className="rounded-full border border-[#B8902E]/35 bg-[#FAF3DE] px-3 py-1 text-xs font-semibold text-[#7A5F0C]">
                  Equilibrio actual: {averageScore}/10
                </span>
              </div>
              <h3 className="mt-2 font-display text-2xl font-medium text-[#123F39] sm:text-3xl">
                Prueba otra perspectiva.
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#4D5E57]">
                Mueve los controles y observa cómo responde tu mapa vital. En tu cuenta podrás guardar evaluaciones y comparar tu evolución.
              </p>
              <div className="mt-4">
                <WheelChart scores={scores} />
              </div>
            </div>

            <div className="space-y-4">
              {LIFE_AREAS.map((area) => (
                <div
                  key={area.key}
                  className="rounded-xl border border-[#123F39]/10 bg-[#FBF9F2]/75 px-4 py-3"
                >
                  <div className="mb-2.5 flex items-center justify-between text-sm">
                    <span id={`preview-${area.key}`} className="font-medium text-[#123F39]">
                      {area.label}
                    </span>
                    <output className="rounded-full border border-[#B8902E]/30 bg-[#FFFDF9] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#7A5F0C]">
                      {scores[area.key]}/10
                    </output>
                  </div>
                  <Slider
                    aria-labelledby={`preview-${area.key}`}
                    min={1}
                    max={10}
                    step={1}
                    value={[scores[area.key]]}
                    onValueChange={(value) =>
                      setScores((current) => ({
                        ...current,
                        [area.key]: value[0],
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        </TabsContent>

        {/* TAB 3: Carta Natal */}
        <TabsContent value="carta" className="m-0 p-6 sm:p-9">
          <div className="grid items-center gap-8 lg:grid-cols-[1fr_1.1fr]">
            <div>
              <p className={styles.eyebrow}>Mapa simbólico personal</p>
              <h3 className="mt-2 font-display text-2xl font-medium text-[#123F39] sm:text-3xl">
                Símbolos para escucharte.
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#4D5E57]">
                Calculada con tu fecha, hora y lugar de nacimiento para explorar preguntas sobre ti. Se plantea como reflexión personal, no como diagnóstico ni predicción.
              </p>

              <div className="mt-6 flex flex-col items-center gap-5 sm:flex-row sm:justify-start">
                <NatalWheelSvg activePoint={activePoint} />
                <div className="space-y-2 text-xs text-[#4D5E57]">
                  <span className="block font-semibold text-[#123F39]">
                    Tres pilares de ejemplo:
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-bold text-[#B8902E]">☉</span> Sol (Esencia)
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-bold text-[#7A5F0C]">☽</span> Luna (Emoción)
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-bold text-[#123F39]">⇡</span> Ascendente (Ritmo)
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { key: "sol", label: "Sol", sign: "Escorpio", Icon: Sun },
                    { key: "luna", label: "Luna", sign: "Piscis", Icon: Moon },
                    { key: "ascendente", label: "Ascendente", sign: "Tauro", Icon: ArrowUp },
                  ] as const
                ).map(({ key, label, sign, Icon }) => {
                  const active = activePoint === key
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setActivePoint(key)}
                      className={`flex flex-col items-center gap-1 rounded-2xl border p-3 text-center transition-all cursor-pointer ${
                        active
                          ? "border-[#123F39] bg-[#123F39] text-white shadow-sm"
                          : "border-[#123F39]/15 bg-[#FBF9F2] text-[#123F39] hover:border-[#B8902E]"
                      }`}
                    >
                      <Icon size={15} className={active ? "text-[#F6D25C]" : "text-[#7A5F0C]"} />
                      <span className="text-xs font-bold">{label}</span>
                      <span className={`text-[11px] ${active ? "text-white/75" : "text-[#4D5E57]"}`}>
                        {sign}
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className="space-y-3 rounded-2xl border border-[#B8902E]/35 bg-[#FBF9F2] p-5">
                <div className="flex items-center justify-between gap-2 border-b border-[#123F39]/10 pb-3">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#7A5F0C]">
                      {currentPoint.role}
                    </span>
                    <h4 className="mt-0.5 flex items-center gap-2 font-display text-xl text-[#123F39]">
                      <span>{currentPoint.symbol}</span>
                      <span>{currentPoint.title}</span>
                    </h4>
                  </div>
                  <span className="rounded-full border border-[#123F39]/15 bg-[#FFFDF9] px-2.5 py-1 text-xs font-medium tabular-nums text-[#123F39]">
                    {currentPoint.degree}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-[#4D5E57]">
                  {currentPoint.description}
                </p>

                <blockquote className="rounded-xl border border-[#B8902E]/25 bg-[#FFFDF9] p-3.5 font-display text-sm italic text-[#123F39]">
                  «{currentPoint.question}»
                </blockquote>

                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-[#4D5E57]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#B8902E]" />
                    {currentPoint.area}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <FileDown className="h-3.5 w-3.5 text-[#236C58]" />
                    Informe imprimible y PDF en tu cuenta
                  </span>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* TAB 4: Mi aprendizaje */}
        <TabsContent value="camino" className="m-0 p-6 sm:p-9">
          <p className={styles.eyebrow}>Aprender · Practicar · Integrar</p>
          <h3 className="mt-2 font-display text-2xl font-medium text-[#123F39] sm:text-3xl">
            Tu camino tiene continuidad.
          </h3>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              { title: "Una clase", body: "Mira el contenido en lecciones breves y a tu ritmo." },
              { title: "Una práctica", body: "Lleva lo aprendido a una acción concreta de tu día." },
              { title: "Tu avance", body: "Retoma donde lo dejaste y celebra tus logros." },
            ].map((step, index) => (
              <div
                key={step.title}
                className="rounded-2xl border border-[#123F39]/12 bg-[#FBF9F2] p-5"
              >
                <span className="font-display text-3xl text-[#B8902E]">
                  0{index + 1}
                </span>
                <h4 className="mt-4 text-base font-semibold text-[#123F39]">
                  {step.title}
                </h4>
                <p className="mt-1.5 text-sm leading-relaxed text-[#4D5E57]">
                  {step.body}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-6 flex items-center gap-2 text-sm font-medium text-[#236C58]">
            <Check size={16} aria-hidden="true" />
            Progreso, rachas y certificados verificables al terminar cada formación.
          </p>
        </TabsContent>

        <p className="border-t border-[#123F39]/10 bg-[#FBF9F2]/60 px-6 py-3 text-xs text-[#4D5E57]">
          Vista de ejemplo interactiva. Dentro de tu cuenta podrás guardar evaluaciones, llevar tu diario y calcular tu carta natal completa.
        </p>
      </Tabs>

      {/* 4-Card 21st.dev Spotlight Bento Service Grid */}
      <div className={styles.bentoGrid} data-gsap="reveal-group">
        {/* Bento 1: Formaciones */}
        <div data-gsap="reveal-item">
          <SpotlightCard className="flex h-full flex-col justify-between p-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF3EA] text-[#123F39]">
                  <BookOpen size={17} aria-hidden="true" />
                </span>
                <span className="rounded-full bg-[#FAF3DE] px-2.5 py-0.5 text-[11px] font-semibold text-[#7A5F0C]">
                  A tu ritmo
                </span>
              </div>
              <h3 className="mt-4 text-base font-semibold text-[#123F39]">
                Formaciones
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4D5E57]">
                Lecciones prácticas con ejercicios aplicables desde el primer día.
              </p>
            </div>
            <div className="mt-4 space-y-2 rounded-xl border border-[#123F39]/10 bg-[#FBF9F2] p-3" aria-hidden="true">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#123F39]">
                <span>Práctica de presencia</span>
                <span className="text-[#236C58]">En curso</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#123F39]/10">
                <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-[#123F39] via-[#236C58] to-[#F6D25C]" />
              </div>
            </div>
          </SpotlightCard>
        </div>

        {/* Bento 2: Diario */}
        <div data-gsap="reveal-item">
          <SpotlightCard className="flex h-full flex-col justify-between p-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF3EA] text-[#123F39]">
                  <NotebookPen size={17} aria-hidden="true" />
                </span>
                <span className="rounded-full bg-[#EEF3EA] px-2.5 py-0.5 text-[11px] font-semibold text-[#236C58]">
                  Privado
                </span>
              </div>
              <h3 className="mt-4 text-base font-semibold text-[#123F39]">
                Diario de reflexión
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4D5E57]">
                Clima emocional, preguntas guía y patrones semanales en tu historial.
              </p>
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5" aria-hidden="true">
              {["Radiante", "En calma", "Neutral", "Sensible"].map((tag, idx) => (
                <span
                  key={tag}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                    idx === 1
                      ? "border-[#B8902E]/45 bg-[#FAF3DE] text-[#123F39]"
                      : "border-[#123F39]/12 bg-[#FBF9F2] text-[#4D5E57]"
                  }`}
                >
                  {tag}
                </span>
              ))}
            </div>
          </SpotlightCard>
        </div>

        {/* Bento 3: Rueda */}
        <div data-gsap="reveal-item">
          <SpotlightCard className="flex h-full flex-col justify-between p-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF3EA] text-[#123F39]">
                  <Compass size={17} aria-hidden="true" />
                </span>
                <span className="rounded-full bg-[#EEF3EA] px-2.5 py-0.5 text-[11px] font-semibold text-[#236C58]">
                  8 áreas
                </span>
              </div>
              <h3 className="mt-4 text-base font-semibold text-[#123F39]">
                Rueda de la vida
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4D5E57]">
                Ocho áreas vitales, una intención semanal e informe descargable.
              </p>
            </div>
            <div className="mt-4 flex justify-center py-1" aria-hidden="true">
              <svg viewBox="0 0 80 80" className="h-14 w-14">
                <circle cx="40" cy="40" r="34" fill="none" stroke="#123F39" strokeOpacity="0.14" />
                <circle cx="40" cy="40" r="22" fill="none" stroke="#123F39" strokeOpacity="0.12" />
                <polygon
                  points="40,10 64,24 68,46 52,66 28,60 16,42 22,22"
                  fill="#F6D25C"
                  fillOpacity="0.32"
                  stroke="#123F39"
                  strokeWidth="1.5"
                />
              </svg>
            </div>
          </SpotlightCard>
        </div>

        {/* Bento 4: Carta Natal */}
        <div data-gsap="reveal-item">
          <SpotlightCard className="flex h-full flex-col justify-between p-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FAF3DE] text-[#7A5F0C]">
                  <Sparkles size={17} aria-hidden="true" />
                </span>
                <span className="rounded-full bg-[#FAF3DE] px-2.5 py-0.5 text-[11px] font-semibold text-[#7A5F0C]">
                  Simbólica
                </span>
              </div>
              <h3 className="mt-4 text-base font-semibold text-[#123F39]">
                Carta natal
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4D5E57]">
                Mapa astrológico como espejo de reflexión personal, no como diagnóstico ni predicción.
              </p>
            </div>
            <div className="mt-4 flex justify-center py-1" aria-hidden="true">
              <svg viewBox="0 0 80 80" className="h-14 w-14">
                <circle cx="40" cy="40" r="34" fill="none" stroke="#B8902E" strokeOpacity="0.55" />
                <circle cx="40" cy="40" r="24" fill="none" stroke="#B8902E" strokeOpacity="0.35" strokeDasharray="3 3" />
                <circle cx="40" cy="40" r="10" fill="#123F39" />
                <circle cx="40" cy="40" r="3" fill="#F6D25C" />
                <circle cx="58" cy="22" r="3.5" fill="#F6D25C" stroke="#123F39" strokeWidth="1" />
                <circle cx="24" cy="56" r="3" fill="#236C58" />
              </svg>
            </div>
          </SpotlightCard>
        </div>
      </div>
    </div>
  )
}
