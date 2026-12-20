import { cn } from '@/lib/utils'

/**
 * El logo de una asociación, o sus iniciales si no tiene. Las personas no
 * llevan foto (el anonimato es lo que les protege); una asociación es una
 * entidad pública y sí.
 *
 * `<img>` y no `next/image`: el logo vive en el almacenamiento de Supabase y no
 * hace falta configurar dominios remotos para una imagen de 1 MB como mucho.
 */
export function LogoAsociacion({
  nombre,
  url,
  tamano = 48,
  className,
}: {
  nombre: string
  url: string | null | undefined
  tamano?: number
  className?: string
}) {
  const iniciales = nombre
    .replace(/^(asociaci[oó]n|fundaci[oó]n)\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')

  const estilo = { width: tamano, height: tamano }
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={`Logo de ${nombre}`}
        width={tamano}
        height={tamano}
        style={estilo}
        className={cn('shrink-0 rounded-xl border border-border bg-background object-contain', className)}
      />
    )
  }
  return (
    <span
      aria-hidden
      style={{ ...estilo, fontSize: Math.round(tamano * 0.36) }}
      className={cn(
        'flex shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 font-bold text-primary',
        className,
      )}
    >
      {iniciales || '·'}
    </span>
  )
}
