import Link from 'next/link'
import type { Metadata } from 'next'
import { HeartHandshake, MapPin } from 'lucide-react'
import { LogoAsociacion } from '@/components/logo-asociacion'
import { MODALIDADES } from '@/lib/provincias'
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
 * y lo que trae gente. Se filtra por tema (`?tema=slug`) y por provincia
 * (`?provincia=…`), y los dos filtros se combinan.
 */
export default async function AsociacionesPage({ searchParams }: { searchParams: Promise<{ tema?: string; provincia?: string }> }) {
  const [{ tema, provincia }, user, todas] = await Promise.all([searchParams, getUser(), asociacionesPublicas()])
  const temas = [...new Map(todas.flatMap((a) => a.temas).map((t) => [t.slug, t])).values()].sort((a, b) =>
    a.label.localeCompare(b.label, 'es'),
  )
  // Solo las provincias en las que hay alguna: un desplegable con 52 opciones
  // vacías no ayuda a nadie.
  const provincias = [...new Set(todas.map((a) => a.provincia).filter((p): p is string => Boolean(p)))].sort((a, b) =>
    a.localeCompare(b, 'es'),
  )
  const filtro = temas.find((t) => t.slug === tema)
  const filtroProvincia = provincias.find((p) => p === provincia)
  const lista = todas
    .filter((a) => !filtro || a.temas.some((t) => t.slug === filtro.slug))
    .filter((a) => !filtroProvincia || a.provincia === filtroProvincia)
  const enlace = (cambios: { tema?: string | null; provincia?: string | null }) => {
    const q = new URLSearchParams()
    const t = cambios.tema !== undefined ? cambios.tema : filtro?.slug
    const p = cambios.provincia !== undefined ? cambios.provincia : filtroProvincia
    if (t) q.set('tema', t)
    if (p) q.set('provincia', p)
    const s = q.toString()
    return s ? `/asociaciones?${s}` : '/asociaciones'
  }

  return (
    <MarcoPublico>
      <Pagina ancho="ancho">
        <CabeceraPagina titulo="Asociaciones" siempreVisible={!user}>
          Entidades que acompañan en metoo. Cada una lleva sus propios grupos y las revisamos antes de que
          aparezcan aquí.
        </CabeceraPagina>

        {temas.length > 1 && (
          <nav aria-label="Filtrar por tema" className="flex flex-wrap gap-2">
            <Chip href={enlace({ tema: null })} activo={!filtro}>
              Todas
            </Chip>
            {temas.map((t) => (
              <Chip key={t.slug} href={enlace({ tema: t.slug })} activo={filtro?.slug === t.slug}>
                {t.label}
              </Chip>
            ))}
          </nav>
        )}

        {provincias.length > 1 && (
          <nav aria-label="Filtrar por provincia" className="flex flex-wrap items-center gap-2">
            <MapPin className="size-4 text-muted-foreground" />
            <Chip href={enlace({ provincia: null })} activo={!filtroProvincia}>
              Toda España
            </Chip>
            {provincias.map((p) => (
              <Chip key={p} href={enlace({ provincia: p })} activo={filtroProvincia === p}>
                {p}
              </Chip>
            ))}
          </nav>
        )}

        {lista.length === 0 ? (
          <EstadoVacio icono={<HeartHandshake />}>
            <p>
              Todavía no hay asociaciones{filtro ? ` de ${filtro.label}` : ''}
              {filtroProvincia ? ` en ${filtroProvincia}` : ''}.
            </p>
          </EstadoVacio>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {lista.map((a) => (
              <Link
                key={a.slug}
                href={`/asociaciones/${a.slug}`}
                className="flex flex-col gap-2 rounded-xl border border-border p-4 transition-colors hover:bg-muted/40"
              >
                <div className="flex items-center gap-3">
                  <LogoAsociacion nombre={a.nombre} url={a.logo_url} tamano={44} />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{a.nombre}</p>
                    {(a.provincia || a.modalidad) && (
                      <p className="text-xs text-muted-foreground">
                        {[a.provincia, a.modalidad ? MODALIDADES[a.modalidad] : null].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                </div>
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
          <p className="font-semibold">¿Eres una asociación?</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Crea grupos para la gente que acompañas, convoca encuentros y ten aquí tu ficha.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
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
