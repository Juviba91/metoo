import { NextResponse } from 'next/server'
import { createClient, getUser } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * Abre un archivo del material de un grupo.
 *
 * El almacenamiento es privado y sin políticas. Aquí se lee la fila con la
 * sesión de la persona: si la política no le deja verla (no está en el grupo,
 * o es algo pendiente de otro), no hay fila y no hay enlace. Si la hay, se
 * firma un enlace de un minuto con la clave de servicio.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; materialId: string }> }) {
  const { id, materialId } = await params
  const user = await getUser()
  if (!user) return NextResponse.redirect(new URL('/auth/login', _req.url))

  const supabase = await createClient()
  const { data: material } = await supabase
    .from('grupo_materiales')
    .select('archivo_path, archivo_nombre, grupo_id')
    .eq('id', materialId)
    .eq('grupo_id', id)
    .maybeSingle()

  if (!material?.archivo_path) return new NextResponse('No encontrado', { status: 404 })

  const { data: firmado, error } = await createAdminClient()
    .storage.from('grupos')
    .createSignedUrl(material.archivo_path, 60, { download: material.archivo_nombre ?? true })

  if (error || !firmado?.signedUrl) {
    console.error('createSignedUrl failed:', error)
    return new NextResponse('No se pudo abrir el archivo', { status: 500 })
  }

  return NextResponse.redirect(firmado.signedUrl)
}
