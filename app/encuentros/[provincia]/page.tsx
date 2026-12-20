import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { Video } from 'lucide-react'
import { MarcoPublico } from '@/components/marco-publico'
import { Pagina, CabeceraPagina, TituloSeccion } from '@/components/pagina'
import { ListaEncuentrosPublicos } from '@/components/lista-encuentros-publicos'
import { asociacionesPublicas } from '@/lib/asociaciones-publicas'
import { encuentrosDeProvincia, encuentrosPublicos } from '@/lib/encuentros-publicos'

type Props = { params: Promise<{ provincia: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = encuentrosDeProvincia(encuentrosPublicos(await asociacionesPublicas()), (await params).provincia)
  if (!r) return { title: 'Encuentros de apoyo' }
  return {
    title: `Encuentros de apoyo en ${r.provincia}`,
    description: `Grupos y encuentros de apoyo entre iguales en ${r.provincia}, organizados por asociaciones revisadas por metoo.`,
    alternates: { canonical: `/encuentros/${(await params).provincia}` },
  }
}

/** «Encuentros de apoyo en Barcelona»: solo existe si hay alguno allí. */
export default async function EncuentrosProvinciaPage({ params }: Props) {
  const r = encuentrosDeProvincia(encuentrosPublicos(await asociacionesPublicas()), (await params).provincia)
  if (!r) notFound()
  return (
    <MarcoPublico>
      <Pagina ancho="normal">
        <CabeceraPagina titulo={`Encuentros de apoyo en ${r.provincia}`} siempreVisible>
          Los organizan asociaciones de {r.provincia} revisadas por metoo. Para apuntarte entras con tu alias; la dirección
          se ve al apuntarte.
        </CabeceraPagina>
        <ListaEncuentrosPublicos encuentros={r.aqui} />
        {r.online.length > 0 && (
          <section>
            <TituloSeccion descripcion="De asociaciones de otras provincias: a una videollamada se va desde casa.">
              <Video /> También por videollamada
            </TituloSeccion>
            <ListaEncuentrosPublicos encuentros={r.online} />
          </section>
        )}
        <p className="text-sm">
          <Link href="/encuentros" className="text-muted-foreground underline hover:text-foreground">
            Ver todos los encuentros
          </Link>
        </p>
      </Pagina>
    </MarcoPublico>
  )
}
