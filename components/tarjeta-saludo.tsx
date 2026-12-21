import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { SiguientePaso } from '@/lib/siguiente-paso'

/** Arriba de Inicio: un saludo y una sola cosa que hacer. Ver `lib/siguiente-paso.ts`. */
export function TarjetaSaludo({ paso }: { paso: SiguientePaso }) {
  return (
    <section aria-label="Para empezar" className="rounded-2xl border border-primary/25 bg-primary/5 p-4">
      <p className="text-xs text-muted-foreground">{paso.saludo}</p>
      <p className="mt-1 text-lg font-semibold leading-snug text-balance">{paso.frase}</p>
      {paso.apoyo && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{paso.apoyo}</p>}
      <Link href={paso.href} className={cn(buttonVariants({ size: 'default' }), 'mt-3')}>
        {paso.boton} →
      </Link>
    </section>
  )
}
