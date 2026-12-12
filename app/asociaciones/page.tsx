import Link from 'next/link'
import type { Metadata } from 'next'
import { HeartHandshake } from 'lucide-react'
import { getUser } from '@/lib/supabase/server'
import { MarcoPublico } from '@/components/marco-publico'
import { Pagina, CabeceraPagina } from '@/components/pagina'
import { EstadoVacio } from '@/components/estado-vacio'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { asociacionesPublicas } from '@/lib/asociaciones-publicas'

export const metadata: Metadata = {
  title: 'Asociaciones',
  description: 'Asociaciones que acompañan en metoo, con grupos moderados por ellas mismas.',
  alternates: { canonical: '/asociaciones' },
}

/**
 * El directorio: las asociaciones aprobadas, con sus temas y cuántos grupos
 * abiertos llevan. Público y para buscadores: es lo que una asociación enseña
 * y lo que trae gente. Se filtra por tema con `?tema=slug`.
 */
export default async function AsociacionesPage({ searchParams }: { searchParams: Promise<{ tema?: string }> }) {
  const [{ tema }, user, todas] = await Promise.all([searchParams, getUser(), asociacionesPublicas()])
  const temas = [...new Map(todas.flatMap((a) => a.temas).map((t) => [t.slug, t])).values()].sort((a, b) =>
    a.label.localeCompare(b.label, 'es'),
  )
  const filtro = temas.find((t) => t.slug === tema)
  const lista = filtro ? todas.filter((a) => a.temas.some((t) => t.slug === filtro.slug)) : todas

  return (
    <MarcoPublico>
      <Pagina ancho="ancho">
        <CabeceraPagina titulo="Asociaciones" siempreVisible={!user}>
          Entidades que acompañan en metoo. Cada una lleva sus propios grupos y las revisamos antes de que
          aparezcan aquí.
        </CabeceraPagina>

        {temas.length > 1 && (
          <nav aria-label="Filtrar por tema" className="flex flex-wrap gap-2">
            <Chip href="/asociaciones" activo={!filtro}>
              Todas
            </Chip>
            {temas.map((t) => (
              <Chip key={t.slug} href={`/asociaciones?tema=${t.slug}`} activo={filtro?.slug === t.slug}>
                {t.label}
              </Chip>
            ))}
          </nav>
        )}

        {lista.length === 0 ? (
          <EstadoVacio icono={<HeartHandshake />}>
            <p>Todavía no hay asociaciones{filtro ? ` de ${filtro.label}` : ''}.</p>
          </EstadoVacio>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {lista.map((a) => (
              <Link
                key={a.slug}
                href={`/asociaciones/${a.slug}`}
                className="flex flex-col gap-2 rounded-xl border border-border p-4 transition-colors hover:bg-muted/40"
              >
                <p className="font-semibold">{a.nombre}</p>
                {a.descripcion && <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{a.descripcion}</p>}
                <p className="mt-auto text-xs text-muted-foreground">
                  {a.temas.map((t) => `#${t.label}`).join(' · ')}
                  {a.grupos.length > 0 && ` · ${a.grupos.length} ${a.grupos.length === 1 ? 'grupo abierto' : 'grupos abiertos'}`}
                </p>
              </Link>
            ))}
          </div>
        )}

        <div className="rounded-xl border border-dashed border-border p-5">
          <p className="font-semibold">¿Lleváis una asociación?</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Cread grupos para la gente que acompañáis, convocad encuentros y tened aquí vuestra ficha.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              href="/asociaciones/alta"
              className="self-center text-sm font-medium underline underline-offset-2 hover:text-foreground/80"
            >
              Mirad lo que ofrecemos, gratis
            </Link>
            {/* Directo al alta: sin cuenta, por «Crear cuenta»; con ella, al
                formulario (si ya es asociación, de ahí pasa a su panel). */}
            <Link
              href={user ? '/onboarding/asociacion' : '/auth/login?rol=asociacion'}
              className={buttonVariants({ size: 'sm' })}
            >
              Registrar mi asociación
            </Link>
          </div>
        </div>
      </Pagina>
    </MarcoPublico>
  )
}

function Chip({ href, activo, children }: { href: string; activo: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={activo ? 'page' : undefined}
      className={cn(
        'rounded-full border px-3 py-1 text-sm transition-colors',
        activo ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-muted',
      )}
    >
      {children}
    </Link>
  )
}
