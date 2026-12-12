import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Logo } from '@/components/logo'
import { BookOpen, HeartHandshake } from 'lucide-react'

interface SiteHeaderPublicProps {
  showAuth?: boolean
  /** El mismo ancho que el contenido de debajo, o el logo queda descuadrado. */
  ancho?: string
}

/**
 * La cabecera de las páginas que se leen sin cuenta. Mismas medidas que
 * SiteHeader (el margen va dentro del contenedor) para que el logo quede en
 * la misma vertical que el contenido.
 */
export function SiteHeaderPublic({ showAuth = true, ancho = 'max-w-4xl' }: SiteHeaderPublicProps) {
  return (
    <header className="sticky top-0 z-10 border-b border-border/60 bg-background/80 backdrop-blur-sm">
      <div className={`mx-auto flex ${ancho} items-center justify-between px-6 py-3`}>
        <Link href="/">
          {/* En el móvil solo el isotipo: con el wordmark no cabe «Asociaciones» escrito. */}
          <Logo size={28} wordmarkClassName="sr-only sm:not-sr-only" />
        </Link>
        <div className="flex items-center gap-1 sm:gap-2">
          {/* Acceso directo a las guías desde cualquier página pública: es lo
              único de metoo que sirve sin cuenta, en el minuto uno. */}
          <Link href="/guias" className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'gap-1.5 px-2 sm:px-3')}>
            <BookOpen className="hidden size-4 sm:block" />
            Guías
          </Link>
          {/* Las asociaciones, igual de a mano: es por donde entran las entidades y
              donde quien busca apoyo ve quién lleva grupos de su tema. En el móvil
              van sin iconos (y el logo sin wordmark) para que quepa el texto
              entero: con solo el icono nadie sabía qué era. */}
          <Link
            href="/asociaciones"
            className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'gap-1.5 px-2 sm:px-3')}
          >
            <HeartHandshake className="hidden size-4 sm:block" />
            Asociaciones
          </Link>
          {showAuth ? (
            <>
              {/* En el ordenador, «Entrar» y «Crear cuenta» abren cada uno su
                  pestaña. En el móvil no caben con «Guías» al lado: queda uno. */}
              <Link
                href="/auth/login"
                className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'hidden sm:inline-flex')}
              >
                Entrar
              </Link>
              {/* En el móvil este es el único botón: lleva a «Entrar», que tiene al
                  lado la pestaña de crear cuenta. */}
              <Link href="/auth/login" className={cn(buttonVariants({ size: 'sm' }), 'sm:hidden')}>
                Entrar
              </Link>
              <Link href="/auth/login?tab=register" className={cn(buttonVariants({ size: 'sm' }), 'hidden sm:inline-flex')}>
                Crear cuenta
              </Link>
            </>
          ) : null}
        </div>
      </div>
    </header>
  )
}
