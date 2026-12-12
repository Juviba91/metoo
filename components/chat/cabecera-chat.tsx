import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { EnlaceVolver } from '@/components/enlace-volver'

/**
 * La cabecera de cualquier conversación (uno a uno, equipo, admin y grupos):
 * volver, quién es, y a la derecha lo propio de cada una. Antes había cuatro,
 * cada una con su tamaño de flecha y sus márgenes.
 */
export function CabeceraChat({
  volver,
  titulo,
  subtitulo,
  enlace,
  acciones,
  children,
}: {
  volver: string
  titulo: React.ReactNode
  subtitulo?: React.ReactNode
  /** Si el título lleva a algún sitio (el perfil, la portada del grupo). */
  enlace?: string
  acciones?: React.ReactNode
  /** Lo que va debajo, dentro de la cabecera (p. ej. un desplegable). */
  children?: React.ReactNode
}) {
  const texto = (
    <>
      <p className="truncate font-semibold leading-tight">{titulo}</p>
      {subtitulo && <p className="truncate text-xs text-muted-foreground">{subtitulo}</p>}
    </>
  )
  return (
    <header className="shrink-0 border-b border-border/60 bg-background/80 backdrop-blur-sm">
      <div className="flex items-center gap-2 px-4 py-2.5">
        <EnlaceVolver
          href={volver}
          aria-label="Volver"
          className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="size-5" />
        </EnlaceVolver>
        {enlace ? (
          <Link href={enlace} className="min-w-0 flex-1 rounded-lg px-1 py-0.5 transition-colors hover:bg-muted">
            {texto}
          </Link>
        ) : (
          <div className="min-w-0 flex-1 px-1 py-0.5">{texto}</div>
        )}
        {acciones && <div className="flex shrink-0 items-center gap-1">{acciones}</div>}
      </div>
      {children}
    </header>
  )
}
