import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * «Visitar web» y «Colabora» pasan por aquí para contar el clic en las cifras
 * de la asociación (solo un número por día) y luego llevan a su enlace. El
 * destino sale de la ficha, nunca de la URL: así no sirve para redirigir a
 * cualquier sitio.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const tipo = request.nextUrl.searchParams.get('a') === 'colabora' ? 'colabora' : 'web'
  const supabase = await createClient()
  const { data } = await supabase
    .from('asociaciones_publicas')
    .select('web, url_colabora')
    .eq('slug', slug)
    .maybeSingle()
  const destino = tipo === 'colabora' ? data?.url_colabora : data?.web
  if (!destino || !/^https?:\/\//i.test(destino)) {
    return NextResponse.redirect(new URL(`/asociaciones/${encodeURIComponent(slug)}`, request.url))
  }
  const { error } = await supabase.rpc('contar_visita_asociacion', { p_slug: slug, p_tipo: tipo })
  if (error) console.error('contar_visita_asociacion failed:', error.message)
  return NextResponse.redirect(destino, 302)
}
