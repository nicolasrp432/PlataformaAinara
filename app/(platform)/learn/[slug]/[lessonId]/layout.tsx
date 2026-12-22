// El visor de lección es inmersivo: `mitra-immersive` anula el ancho máximo y el
// padding del contenedor de plataforma (ver globals.css), en lugar de restarlos
// con márgenes negativos que se descuadran cuando cambia ese padding.
// La cabecera y la barra inferior globales de móvil se ocultan solas en esta
// ruta (ver `isImmersiveRoute` en lib/navigation.ts).
export default function LearnLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="mitra-immersive min-h-screen">
      {children}
    </div>
  )
}
