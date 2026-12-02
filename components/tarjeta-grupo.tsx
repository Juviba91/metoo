import { TarjetaConversacion } from '@/components/tarjeta-conversacion'
import type { GrupoVisible } from '@/lib/grupos'

/** Un grupo en una lista (Grupos y Chats): la tarjeta de cualquier conversación, con su descripción. */
export function TarjetaGrupo({ grupo: g }: { grupo: GrupoVisible }) {
  const n = Number(g.miembros)
  return (
    <TarjetaConversacion
      href={`/dashboard/grupos/${g.id}`}
      titulo={g.nombre}
      sinLeer={g.sin_leer}
      linea={`#${g.tema} · ${g.organizacion} · ${n} ${n === 1 ? 'persona' : 'personas'}${g.abierto ? '' : ' · Con invitación'}`}
    >
      {g.descripcion && <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{g.descripcion}</p>}
    </TarjetaConversacion>
  )
}
