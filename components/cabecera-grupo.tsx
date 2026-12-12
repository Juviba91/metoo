import Link from 'next/link'
import { FileText, Megaphone, Users } from 'lucide-react'
import { CabeceraChat } from '@/components/chat/cabecera-chat'

/**
 * La cabecera de un grupo: la de cualquier chat, con los accesos al tablón
 * (aviso, encuestas, encuentros), al material y a los miembros a la derecha. La misma en las tres pantallas del grupo.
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
  activa: 'chat' | 'tablon' | 'material' | 'miembros'
  /** Material pendiente de aprobar (solo se lo pasa la organización). */
  pendientes?: number
}) {
  const pestana = (clave: typeof activa) =>
    `relative flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs transition-colors ${
      activa === clave ? 'bg-muted font-medium text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
    }`
  return (
    <CabeceraChat
      volver={volver}
      titulo={nombre}
      subtitulo={detalle}
      enlace={activa === 'chat' ? undefined : `/dashboard/grupos/${grupoId}`}
      acciones={
        <nav className="flex items-center gap-1" aria-label="Secciones del grupo">
          <Link href={`/dashboard/grupos/${grupoId}/tablon`} className={pestana('tablon')}>
            <Megaphone className="size-4" />
            <span className="hidden sm:inline">Tablón</span>
          </Link>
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
      }
    />
  )
}
