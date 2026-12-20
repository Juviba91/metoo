import Link from 'next/link'
import { createClient } from '@supabase/supabase-js'
import { LogoAsociacion } from '@/components/logo-asociacion'
import { ordenarParaPortada } from '@/lib/asociaciones-publicas'

type Fila = { slug: string; nombre: string; logo_url: string | null }

/**
 * En la portada: las asociaciones que ya están en metoo, con su logo. Da
 * confianza a quien llega (no es una app suelta) y visibilidad a ellas.
 *
 * Sin cookies, como `TemasConVoluntarios`: la portada sigue estática y se
 * regenera cada hora (o al momento, cuando una asociación cambia su ficha).
 * Si falla, se anota —que no desaparezcan en silencio— y se repite sin el
 * logo; si no hay ninguna, no se pinta nada.
 */
export async function AsociacionesEnMetoo() {
  let filas: Fila[] = []
  try {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const completa = await supabase.from('asociaciones_publicas').select('slug, nombre, logo_url').limit(60)
    if (!completa.error) {
      filas = (completa.data ?? []) as Fila[]
    } else {
      console.error('portada: asociaciones_publicas failed:', completa.error.message)
      const basica = await supabase.from('asociaciones_publicas').select('slug, nombre').limit(60)
      if (basica.error) {
        console.error('portada: asociaciones_publicas (básicas) failed:', basica.error.message)
        return null
      }
      filas = ((basica.data ?? []) as { slug: string; nombre: string }[]).map((f) => ({ ...f, logo_url: null }))
    }
  } catch (e) {
    console.error('portada: asociaciones_publicas threw:', e)
    return null
  }
  filas = ordenarParaPortada(filas).slice(0, 12)
  if (filas.length === 0) return null

  return (
    <section className="mx-auto max-w-3xl px-6 py-8 text-center">
      <p className="mb-4 text-sm text-muted-foreground">Asociaciones que ya están en metoo</p>
      <ul className="flex flex-wrap justify-center gap-4">
        {filas.map((a) => (
          <li key={a.slug}>
            <Link href={`/asociaciones/${a.slug}`} className="flex w-20 flex-col items-center gap-1.5 text-xs hover:underline">
              <LogoAsociacion nombre={a.nombre} url={a.logo_url} tamano={56} />
              <span className="line-clamp-2 leading-tight">{a.nombre}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/asociaciones" className="mt-4 inline-block text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground">
        Ver todas
      </Link>
    </section>
  )
}
