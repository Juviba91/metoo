import { createAdminClient } from '@/lib/supabase/admin'
import { hilosDeEquipo, NOMBRE_EQUIPO } from '@/lib/equipo'
import { todasLasFilas } from '@/lib/todas-las-filas'
import type { Metadata } from 'next'
import { Pagina, CabeceraPagina, Volver } from '@/components/pagina'
import { exigirAdmin } from '@/lib/admin'
import { TarjetaConversacion } from '@/components/tarjeta-conversacion'
import { MarcoApp } from '@/components/marco-app'

export const metadata: Metadata = { title: 'Chats admin' }

/**
 * Tu bandeja: una conversación por persona, con todas las que hay en metoo.
 * Primero a quien le debes respuesta, luego las conversaciones abiertas y, al
 * final, quienes aún no han hablado con el equipo (por si quieres escribirles tú).
 */
export default async function MensajesEquipoPage() {
  await exigirAdmin()

  const admin = createAdminClient()
  const [{ data: perfiles }, { data: mensajes }] = await Promise.all([
    todasLasFilas((a, b) => admin.from('profiles').select('id, alias, role, city').is('deleted_at', null).order('id').range(a, b)),
    todasLasFilas((a, b) =>
      admin
        .from('mensajes_equipo')
        .select('usuario_id, del_equipo, contenido, creado_en')
        .order('creado_en', { ascending: false })
        .order('id', { ascending: false })
        .range(a, b),
    ),
  ])

  const hilos = hilosDeEquipo(
    (perfiles ?? []) as { id: string; alias: string; role: string | null; city: string | null }[],
    (mensajes ?? []) as { usuario_id: string; del_equipo: boolean; contenido: string; creado_en: string }[],
  )
  const esperando = hilos.filter((h) => h.esperando).length

  return (
    <MarcoApp barra={false}>
      <Pagina abajo="nada">
        <Volver href="/admin">Admin</Volver>

        <CabeceraPagina titulo="Chats admin">
          Escribes como «{NOMBRE_EQUIPO}». {esperando > 0 ? `${esperando} esperando respuesta.` : 'Nadie espera respuesta.'} Pulsa a una persona para
          escribirle, hayan escrito antes o no.
        </CabeceraPagina>

        <ul className="space-y-2">
          {hilos.map((h) => (
            <li key={h.id}>
              <TarjetaConversacion
                href={`/admin/mensajes/${h.id}`}
                titulo={h.alias}
                junto={
                  <span className="truncate text-xs font-normal text-muted-foreground">
                    {h.rol === 'volunteer' ? '💛 Acompaña' : h.rol === 'seeker' ? '🤝 Busca apoyo' : ''}
                    {h.ciudad ? ` · ${h.ciudad}` : ''}
                  </span>
                }
                estado={h.esperando ? <span className="text-primary">Responder</span> : null}
                sinLeer={h.esperando}
                linea={h.ultimo ? `${h.ultimo.del_equipo ? 'Tú: ' : ''}${h.ultimo.contenido}` : 'Sin conversación todavía'}
              />
            </li>
          ))}
        </ul>
      </Pagina>
    </MarcoApp>
  )
}
