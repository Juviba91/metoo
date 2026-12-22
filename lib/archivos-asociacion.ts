import { createAdminClient } from '@/lib/supabase/admin'

/**
 * Borra los archivos públicos de una asociación que se da de baja: el logo y las
 * imágenes de sus publicaciones, que van en una carpeta con su id.
 *
 * `eliminar_mi_cuenta()` borra las filas, pero los archivos viven en el
 * almacenamiento: seguían accesibles para quien tuviera el enlace, y
 * /privacidad promete que se eliminan. Las personas no suben imágenes: para
 * ellas las carpetas están vacías y no hace nada.
 *
 * Nunca lanza: la cuenta ya está borrada y un fallo aquí no puede cortar la salida.
 */
export async function borrarArchivosAsociacion(id: string): Promise<void> {
  await Promise.all(
    ['logos', 'publicaciones'].map(async (bucket) => {
      try {
        const almacen = createAdminClient().storage.from(bucket)
        // `list` devuelve como mucho 1.000: se repite hasta vaciar la carpeta.
        for (;;) {
          const { data, error } = await almacen.list(id, { limit: 1000 })
          if (error) throw error
          if (!data?.length) return
          const { error: alBorrar } = await almacen.remove(data.map((f) => `${id}/${f.name}`))
          if (alBorrar) throw alBorrar
          if (data.length < 1000) return
        }
      } catch (e) {
        console.error(`borrarArchivosAsociacion (${bucket}) failed:`, e)
      }
    }),
  )
}
