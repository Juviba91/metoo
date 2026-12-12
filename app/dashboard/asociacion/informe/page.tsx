import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { createClient, getUser } from '@/lib/supabase/server'
import { MarcoApp } from '@/components/marco-app'
import { Pagina, CabeceraPagina, TituloSeccion, Volver } from '@/components/pagina'
import { Imprimir } from '@/components/imprimir'
import { MensajeError } from '@/components/ui/mensaje-error'
import { misAsociaciones } from '@/lib/asociaciones-servidor'
import { fecha } from '@/lib/fechas'
import { nombreMes, periodoPorDefecto, totales, type Informe } from '@/lib/informe'

export const metadata: Metadata = { title: 'Informe de actividad', robots: { index: false, follow: false } }

type Props = { searchParams: Promise<{ asociacion?: string; desde?: string; hasta?: string }> }

const FECHA = /^\d{4}-\d{2}-\d{2}$/

/**
 * Cifras de los grupos y encuentros de una asociación, por meses. Sin nombres
 * ni alias. Pensado para pegarlo en una memoria o adjuntarlo a una subvención:
 * se imprime o se guarda en PDF desde el navegador.
 */
export default async function InformePage({ searchParams }: Props) {
  const user = await getUser()
  if (!user) redirect('/auth/login')

  const [q, { propia, equipo }] = await Promise.all([searchParams, misAsociaciones(user.id)])
  const posibles = [...(propia ? [propia] : []), ...equipo].filter((a) => a.estado === 'aprobada')
  const asociacion = posibles.find((a) => a.id === q.asociacion) ?? posibles[0]
  if (!asociacion) redirect('/dashboard')

  const defecto = periodoPorDefecto()
  const desde = q.desde && FECHA.test(q.desde) ? q.desde : defecto.desde
  const hasta = q.hasta && FECHA.test(q.hasta) ? q.hasta : defecto.hasta

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('informe_asociacion', { p_org: asociacion.id, p_desde: desde, p_hasta: hasta })
  const informe = data as unknown as Informe | null
  const t = informe ? totales(informe.meses) : null

  return (
    <MarcoApp barra={false}>
      <style>{`@media print { header, nav, .no-imprimir { display: none !important; } @page { size: A4; margin: 14mm; } }`}</style>
      <Pagina ancho="normal" abajo="nada">
        <div className="no-imprimir flex flex-wrap items-center justify-between gap-3">
          <Volver href={propia ? '/dashboard/asociacion' : '/dashboard/grupos'}>{propia ? 'Tu asociación' : 'Grupos'}</Volver>
          <Imprimir />
        </div>

        <CabeceraPagina titulo={`Actividad de ${asociacion.nombre} en metoo`} siempreVisible>
          Del {fecha(desde)} al {fecha(hasta)}. Generado el {fecha(new Date().toISOString())}.
        </CabeceraPagina>

        <form className="no-imprimir flex flex-wrap items-end gap-3 text-sm">
          {posibles.length > 1 && (
            <label className="space-y-1">
              <span className="block text-xs text-muted-foreground">Asociación</span>
              <select name="asociacion" defaultValue={asociacion.id} className="rounded-lg border border-border bg-background px-2 py-1.5">
                {posibles.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nombre}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="space-y-1">
            <span className="block text-xs text-muted-foreground">Desde</span>
            <input type="date" name="desde" defaultValue={desde} className="rounded-lg border border-border bg-background px-2 py-1.5" />
          </label>
          <label className="space-y-1">
            <span className="block text-xs text-muted-foreground">Hasta</span>
            <input type="date" name="hasta" defaultValue={hasta} className="rounded-lg border border-border bg-background px-2 py-1.5" />
          </label>
          <button type="submit" className="rounded-lg border border-border px-3 py-1.5 hover:bg-muted">
            Ver
          </button>
        </form>

        {error || !informe || !t ? (
          <MensajeError>No se ha podido preparar el informe. Inténtalo de nuevo en un rato.</MensajeError>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Cifra valor={informe.personas_ahora} texto="personas en vuestros grupos hoy" />
              <Cifra valor={t.nuevas_personas} texto="personas nuevas en el periodo" />
              <Cifra valor={t.mensajes} texto="mensajes de participantes" />
              <Cifra valor={t.asistentes} texto={`plazas ocupadas en ${t.encuentros} ${t.encuentros === 1 ? 'encuentro' : 'encuentros'}`} />
            </div>

            <section>
              <TituloSeccion>Mes a mes</TituloSeccion>
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Mes</th>
                      <th className="px-3 py-2 text-right font-medium">Nuevas</th>
                      <th className="px-3 py-2 text-right font-medium">Escriben</th>
                      <th className="px-3 py-2 text-right font-medium">Mensajes</th>
                      <th className="px-3 py-2 text-right font-medium">Encuentros</th>
                      <th className="px-3 py-2 text-right font-medium">Asistentes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {informe.meses.map((m) => (
                      <tr key={m.mes}>
                        <td className="whitespace-nowrap px-3 py-2">{nombreMes(m.mes)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{m.nuevas_personas}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{m.personas_que_escriben}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{m.mensajes}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{m.encuentros}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{m.asistentes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {informe.por_tema.length > 0 && (
              <section>
                <TituloSeccion>Personas por tema</TituloSeccion>
                <ul className="divide-y divide-border rounded-xl border border-border text-sm">
                  {informe.por_tema.map((x) => (
                    <li key={x.tema} className="flex justify-between px-3 py-2">
                      <span>{x.tema}</span>
                      <span className="tabular-nums">{x.personas}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="text-sm text-muted-foreground">
              <p>
                {informe.grupos_activos} {informe.grupos_activos === 1 ? 'grupo activo' : 'grupos activos'} · equipo de{' '}
                {informe.equipo} {informe.equipo === 1 ? 'persona' : 'personas'} · {informe.encuestas}{' '}
                {informe.encuestas === 1 ? 'encuesta' : 'encuestas'} con {informe.votos} {informe.votos === 1 ? 'voto' : 'votos'}.
              </p>
              <p className="mt-2 text-xs leading-relaxed">
                Cómo se cuenta: las personas participantes no incluyen a la asociación ni a su equipo. «Escriben» son las
                personas distintas que escribieron ese mes. Las cifras no llevan nombres ni alias: en metoo nadie da su
                nombre real.
              </p>
            </section>
          </>
        )}
      </Pagina>
    </MarcoApp>
  )
}

function Cifra({ valor, texto }: { valor: number; texto: string }) {
  return (
    <div className="rounded-xl border border-border p-4">
      <p className="text-2xl font-bold tabular-nums">{valor}</p>
      <p className="mt-1 text-xs leading-snug text-muted-foreground">{texto}</p>
    </div>
  )
}
