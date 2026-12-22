import { trocearEnlaces } from '@/lib/enlaces'

/** Texto con sus enlaces clicables (abren aparte, sin pasar referer ni posicionar). */
export function TextoConEnlaces({ texto, className }: { texto: string; className?: string }) {
  return (
    <>
      {trocearEnlaces(texto).map((t, i) =>
        t.href ? (
          <a key={i} href={t.href} target="_blank" rel="noopener noreferrer nofollow ugc" className={`break-all underline ${className ?? ''}`.trim()}>
            {t.texto}
          </a>
        ) : (
          <span key={i}>{t.texto}</span>
        ),
      )}
    </>
  )
}
