import Link from 'next/link'
import { ArrowLeft, FileText, Users } from 'lucide-react'

/**
 * La cabecera de un grupo, igual en el chat, el material y los miembros: volver,
 * el nombre, y los accesos a lo demás. La pestaña en la que estás va marcada.
 */
export function CabeceraGrupo({
  grupoId,
  nombre,
  detalle,
  volver,
  activa,
  pendientes = 0,
}: {
  grupoId: string
  nombre: string
  detalle: string
  volver: string
  activa: 'chat' | 'material' | 'miembros'
  /** Material pendiente de aprobar (solo se lo pasa la organización). */
  pendientes?: number
}) {
  const pestana = (clave: typeof activa) =>
    `relative flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs transition-colors ${
      activa === clave ? 'bg-muted font-medium text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
    }`
  return (
    <header className="flex shrink-0 items-center gap-2 border-b border-border/60 bg-background/80 px-4 py-2.5 backdrop-blur-sm">
      <Link
        href={volver}
        aria-label="Volver"
        className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <ArrowLeft className="size-5" />
      </Link>
      <Link href={`/dashboard/grupos/${grupoId}`} className="min-w-0 flex-1">
        <p className="truncate font-semibold leading-tight">{nombre}</p>
        <p className="truncate text-xs text-muted-foreground">{detalle}</p>
      </Link>
      <nav className="flex shrink-0 items-center gap-1" aria-label="Secciones del grupo">
        <Link href={`/dashboard/grupos/${grupoId}/material`} className={pestana('material')}>
          <FileText className="size-4" />
          <span className="hidden sm:inline">Material</span>
          {pendientes > 0 && (
            <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
              {pendientes > 9 ? '9+' : pendientes}
            </span>
          )}
        </Link>
        <Link href={`/dashboard/grupos/${grupoId}/miembros`} className={pestana('miembros')}>
          <Users className="size-4" />
          <span className="hidden sm:inline">Miembros</span>
        </Link>
      </nav>
    </header>
  )
}
