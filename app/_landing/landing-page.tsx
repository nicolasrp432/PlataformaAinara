import Link from "next/link"
import { ArrowRight, BookOpen, Menu } from "lucide-react"
import { BrandLockup } from "@/components/ui/brand"
import { MediaImage } from "@/components/media/media-image"
import { MENTOR_EXPERIENCE_LABEL, MENTOR_PROFILE } from "@/lib/mentor"
import { TESTIMONIALS } from "@/lib/landing-content"
import { SignupButton, SignupProvider } from "./signup-provider"
import { LandingScroll } from "./landing-scroll"
import { VslHero } from "./vsl-hero"
import { ProblemMethodSection } from "./problem-method"
import { FirstPractice } from "./first-practice"
import { ToolTheatre } from "./tool-theatre"
import { MentorVisual } from "./mentor-visual"
import { TestimonialPlayer } from "./testimonial-player"
import { PricingSection } from "./pricing-section"
import { FaqSection } from "./faq-section"
import { StickyCtaBar } from "./sticky-cta-bar"
import { Magnetic } from "./landing-motion"
import styles from "./sales.module.css"

interface Formation {
  id: string
  title: string
  slug: string
  description: string | null
  thumbnail_url: string | null
  duration_minutes: number | null
  sample: { id: string; title: string; duration: number | null } | null
}

export interface PublicTestimonial {
  id: string
  subject_name: string | null
  caption: string
  testimonial_text: string | null
  playback_url: string | null
  thumbnail_url: string | null
}

const NAVIGATION = [
  { href: "#metodo", label: "Método" },
  { href: "#dentro", label: "Plataforma" },
  { href: "#formaciones", label: "Formaciones" },
  { href: "#mentora", label: "Ainara" },
  { href: "#precios", label: "Precios" },
] as const

export function LandingPage({
  formations,
  catalogError,
  testimonials = [],
}: {
  formations: Formation[]
  catalogError: boolean
  testimonials?: PublicTestimonial[]
}) {
  return (
    <SignupProvider>
      <LandingScroll />
      <div className={styles.page}>
        {/* Cabecera flotante */}
        <header className={styles.headerWrap}>
          <div className={styles.headerPill} data-landing-header="true">
            <Link
              href="/"
              className="flex items-center gap-2.5 focus-visible:rounded-full"
            >
              <BrandLockup size="sm" />
            </Link>

            <nav aria-label="Secciones" className={styles.navLinks}>
              {NAVIGATION.map((item) => (
                <a key={item.href} href={item.href}>
                  {item.label}
                </a>
              ))}
            </nav>

            <div className={styles.headerActions}>
              <Link href="/login" className={styles.loginLink}>
                Acceder
              </Link>
              <div className="hidden sm:block">
                <Magnetic strength={6}>
                  <SignupButton
                    size="sm"
                    className={`${styles.ctaPine} ${styles.ctaPineSm}`}
                  >
                    Empezar gratis
                  </SignupButton>
                </Magnetic>
              </div>

              <details className={`${styles.mobileMenu} lg:hidden`}>
                <summary aria-label="Menú de navegación">
                  <Menu size={20} aria-hidden="true" />
                </summary>
                <nav aria-label="Secciones móviles" className={styles.mobileDrawer}>
                  {NAVIGATION.map((item) => (
                    <a key={item.href} href={item.href}>
                      {item.label}
                    </a>
                  ))}
                  <Link
                    href="/register"
                    className="mt-1 justify-center rounded-full bg-[#193F38] text-center font-semibold !text-white hover:!bg-[#236C58]"
                  >
                    Empezar gratis
                  </Link>
                </nav>
              </details>
            </div>
          </div>
        </header>

        <main>
          {/* 1. Promesa y vídeo de presentación */}
          <VslHero />

          {/* 2. Lo que pasa hoy y cómo lo trabaja Mitra (#metodo) */}
          <ProblemMethodSection />

          {/* 3. Live Interactive Emotional Rehearsal (#practica) */}
          <FirstPractice />

          {/* 4. Cada herramienta, explicada en un vídeo corto (#dentro) */}
          <section
            id="dentro"
            className={`${styles.section} ${styles.sectionLinen}`}
            aria-labelledby="dentro-title"
          >
            <div className={styles.container}>
              <div className={styles.sectionHead} data-gsap="reveal">
                <h2 id="dentro-title" className={styles.displayTitle}>
                  De dónde sale <em>cada herramienta.</em>
                </h2>
                <p>
                  Siete vídeos de menos de un minuto. Qué se ha estudiado, qué no promete y cómo
                  la usarás dentro de Mitra.
                </p>
              </div>
              <ToolTheatre />
            </div>
          </section>

          {/* 5. Real Published Formations Catalog (#formaciones) */}
          <section
            id="formaciones"
            className={styles.section}
            aria-labelledby="formations-title"
          >
            <div className={styles.container}>
              <div className={styles.sectionHead} data-gsap="reveal">
                <h2 id="formations-title" className={styles.displayTitle}>
                  Elige tu <em>primera clase.</em>
                </h2>
                <p>
                  La primera lección de cada formación es gratis y se ve completa. Sin tarjeta ni
                  compromiso.
                </p>
              </div>

              {formations.length > 0 ? (
                <div className={styles.coursesGrid} data-gsap="reveal-group">
                  {formations.map((formation) => (
                    <div key={formation.id} data-gsap="reveal-item" className="h-full">
                      <Link
                        href={
                          formation.sample
                            ? `/learn/${formation.slug}/${formation.sample.id}`
                            : `/formations/${formation.slug}`
                        }
                        prefetch={false}
                        className={styles.courseCard}
                      >
                        <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#E7E2D5]">
                          <MediaImage
                            src={formation.thumbnail_url}
                            alt={formation.title}
                            seed={formation.slug}
                            fill
                            sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 33vw"
                            className="object-cover transition-transform duration-700 ease-out hover:scale-105"
                          />
                          {formation.sample && (
                            <span className="absolute left-4 top-4 rounded-full bg-[#F6D25C] px-3 py-1 text-xs font-semibold text-[#171717]">
                              Primera clase gratis
                            </span>
                          )}
                        </div>

                        <div className="flex flex-1 flex-col justify-between p-6">
                          <div>
                            <h3 className="font-display text-2xl font-medium tracking-tight text-[#193F38]">
                              {formation.title}
                            </h3>
                            {formation.sample && (
                              <p className="mt-2 text-xs font-semibold text-[#7A5F0C]">
                                {formation.sample.title}
                                {formation.sample.duration
                                  ? ` · ${Math.ceil(formation.sample.duration / 60)} min`
                                  : ""}
                              </p>
                            )}
                            {formation.description && (
                              <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-[#535D59]">
                                {formation.description}
                              </p>
                            )}
                          </div>

                          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#193F38]/10 pt-4 text-sm">
                            {formation.duration_minutes ? (
                              <span className="text-xs font-medium text-[#535D59]">
                                Curso · {formation.duration_minutes} min
                              </span>
                            ) : (
                              <span />
                            )}
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[#236C58]">
                              {formation.sample
                                ? "Entrar para ver la clase"
                                : "Consultar el curso"}
                              <ArrowRight size={15} aria-hidden="true" />
                            </span>
                          </div>
                        </div>
                      </Link>
                    </div>
                  ))}
                </div>
              ) : (
                <div
                  className="flex flex-col items-start gap-4 rounded-2xl border border-[#193F38]/15 bg-[#FFFDF9] p-8"
                  data-gsap="reveal"
                >
                  <BookOpen size={30} className="text-[#236C58]" aria-hidden="true" />
                  <h3 className="font-display text-2xl text-[#193F38]">
                    {catalogError
                      ? "No hemos podido cargar los cursos ahora mismo."
                      : "Pronto habrá nuevas formaciones disponibles."}
                  </h3>
                  <p className="max-w-md text-sm text-[#535D59]">
                    {catalogError ? (
                      <>
                        Puedes volver a consultar el catálogo completo desde{" "}
                        <Link className="font-semibold text-[#193F38] underline" href="/library">
                          Cursos
                        </Link>
                        .
                      </>
                    ) : (
                      "Mientras tanto, puedes crear tu cuenta gratis y empezar hoy con el diario de reflexión y la rueda de la vida."
                    )}
                  </p>
                  <SignupButton className={styles.ctaPine}>
                    Crear cuenta gratis
                  </SignupButton>
                </div>
              )}
            </div>
          </section>

          {/* 6. Authority & 1:1 Mentorship Section — Deep Forest Pine (#mentora) */}
          <section
            id="mentora"
            className={`${styles.section} ${styles.sectionDark}`}
            aria-labelledby="mentor-title"
          >
            <div className={`${styles.container} ${styles.mentorGrid}`}>
              <MentorVisual
                portrait={MENTOR_PROFILE.portrait}
                alt="Ainara Unamunzaga, fundadora y mentora de Mitra"
                experienceLabel={MENTOR_EXPERIENCE_LABEL}
              />

              <div data-gsap="reveal">
                <h2
                  id="mentor-title"
                  className={`${styles.displayTitle} ${styles.displayTitleLight}`}
                >
                  Una persona.
                  <br />
                  <em>Tu proceso.</em>
                </h2>
                <p className="mt-5 text-lg font-medium leading-relaxed text-[#F8F5EF]">
                  {MENTOR_PROFILE.tagline}
                </p>
                <p className="mt-4 text-sm leading-relaxed text-[#DCE5E0]/80">
                  {MENTOR_PROFILE.bio}
                </p>

                <div className="mt-6 flex flex-wrap gap-2">
                  {MENTOR_PROFILE.specialties.map((specialty) => (
                    <span
                      key={specialty}
                      className="rounded-full border border-[#F6D25C]/28 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-[#F8F5EF]/90"
                    >
                      {specialty}
                    </span>
                  ))}
                </div>
              </div>

              <div className={styles.mentorSpineWrap} data-gsap="reveal">
                <div className={styles.mentorSpineTrack} aria-hidden="true">
                  <div className={styles.mentorSpineFill} data-gsap="spine" />
                </div>

                {MENTOR_PROFILE.approach.map((step) => (
                  <div key={step.title} className={styles.mentorStepNode}>
                    <span className={styles.mentorStepDot} aria-hidden="true" />
                    <h3 className="text-lg font-semibold text-white">
                      {step.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#DCE5E0]/78">
                      {step.description}
                    </p>
                  </div>
                ))}

                <p className="border-t border-white/12 pt-4 text-xs leading-relaxed text-[#DCE5E0]/72">
                  La mentoría 1 a 1 está incluida con el plan de Acompañamiento mensual. Con Acceso completo puedes reservar sesiones sueltas cuando lo necesites.
                </p>
              </div>
            </div>
          </section>

          {/* 7. Honest Verified Testimonials (auto-renders only when real data exists) */}
          {(TESTIMONIALS.length > 0 || testimonials.length > 0) && (
            <section
              className={`${styles.section} ${styles.sectionLinen}`}
              aria-labelledby="testimonials-title"
            >
              <div className={styles.container}>
                <div className="mb-10 max-w-2xl" data-gsap="reveal">
                  <h2 id="testimonials-title" className={styles.displayTitle}>
                    Lo que cuentan quienes <em>han estado aquí.</em>
                  </h2>
                </div>

                <div
                  className="grid gap-6 md:grid-cols-3"
                  data-gsap="reveal-group"
                >
                  {testimonials.map((testimonial) => (
                    <figure
                      key={testimonial.id}
                      data-gsap="reveal-item"
                      className="flex h-full flex-col justify-between rounded-2xl border border-[#193F38]/14 bg-[#FFFDF9] p-6 shadow-sm"
                    >
                      <div>
                        {testimonial.playback_url && (
                          <TestimonialPlayer
                            src={testimonial.playback_url}
                            title={
                              testimonial.subject_name || "Experiencia compartida"
                            }
                          />
                        )}
                        <blockquote className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-[#193F38]">
                          {testimonial.testimonial_text || testimonial.caption}
                        </blockquote>
                      </div>
                      {testimonial.subject_name && (
                        <figcaption className="mt-5 border-t border-[#193F38]/10 pt-3.5 text-sm font-semibold text-[#193F38]">
                          {testimonial.subject_name}
                        </figcaption>
                      )}
                    </figure>
                  ))}

                  {TESTIMONIALS.map((testimonial) => (
                    <figure
                      key={testimonial.name}
                      data-gsap="reveal-item"
                      className="flex h-full flex-col justify-between rounded-2xl border border-[#193F38]/14 bg-[#FFFDF9] p-6 shadow-sm"
                    >
                      <blockquote className="font-display text-lg leading-relaxed text-[#193F38]">
                        «{testimonial.quote}»
                      </blockquote>
                      <figcaption className="mt-5 border-t border-[#193F38]/10 pt-4">
                        <strong className="block text-sm font-semibold text-[#193F38]">
                          {testimonial.name}
                        </strong>
                        {testimonial.context && (
                          <p className="text-xs text-[#535D59]">
                            {testimonial.context}
                          </p>
                        )}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* 8. Transparent Pricing & Services Matrix (#precios) */}
          <PricingSection />

          {/* 9. Objection-Handling FAQ Accordion */}
          <FaqSection />

          {/* 10. Final Conversion Card + Minimalist Dark Footer */}
          <div id="cierre-final" className={styles.finaleOuter}>
            <section
              className={styles.container}
              aria-labelledby="final-cta-title"
            >
              <div className={styles.finaleCard} data-gsap="reveal">
                <h2
                  id="final-cta-title"
                  className={`${styles.displayTitle} ${styles.displayTitleLight} mx-auto max-w-xl`}
                >
                  ¿Qué te gustaría
                  <br />
                  <em>practicar hoy?</em>
                </h2>
                <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-[#DCE5E0]/85">
                  Elige una formación, entra en tu diario privado y prueba la primera clase a tu ritmo.
                </p>

                <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
                  <Magnetic strength={10}>
                    <SignupButton className={styles.ctaGold}>
                      <span>Empezar gratis ahora</span>
                      <ArrowRight size={17} aria-hidden="true" />
                    </SignupButton>
                  </Magnetic>
                  <Link
                    href="/login"
                    className="inline-flex min-h-11 items-center px-3 text-sm font-semibold text-[#F8F5EF] underline decoration-[#F6D25C]/50 underline-offset-4 transition-colors hover:text-[#F6D25C]"
                  >
                    Ya tengo cuenta
                  </Link>
                </div>

                <p className="mt-5 text-xs text-[#DCE5E0]/65">
                  Sin tarjeta · Sin compromiso · A tu ritmo
                </p>
              </div>
            </section>

            <footer className={styles.footerBar}>
              <div
                className={`${styles.container} flex flex-wrap items-center justify-between gap-6`}
              >
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="font-display text-2xl font-medium text-white">
                    Mitra
                  </span>
                  <span className="text-sm text-[#DCE5E0]/65">
                    Desde la raíz. Con Ainara.
                  </span>
                </div>
                <nav
                  aria-label="Enlaces legales"
                  className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm"
                >
                  {[
                    { href: "/legal", label: "Aviso legal" },
                    { href: "/privacy", label: "Privacidad" },
                    { href: "/cookies", label: "Cookies" },
                    { href: "/terms", label: "Términos" },
                    { href: "/login", label: "Acceso" },
                  ].map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="transition-colors hover:text-[#F6D25C]"
                    >
                      {item.label}
                    </Link>
                  ))}
                </nav>
              </div>
            </footer>
          </div>
        </main>
        <StickyCtaBar />
      </div>
    </SignupProvider>
  )
}
