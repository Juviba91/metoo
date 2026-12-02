/**
 * Lo que se ve cuando una lista está vacía: un recuadro de borde discontinuo,
 * un icono si ayuda y una o dos frases. El mismo en toda la app; antes había
 * tres tamaños y dos bordes distintos para lo mismo.
 */
export function EstadoVacio({ icono, children }: { icono?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-border px-6 py-10 text-center text-sm leading-relaxed text-muted-foreground">
      {icono && <div className="mb-3 flex justify-center text-3xl leading-none [&_svg]:size-7">{icono}</div>}
      <div className="space-y-1">{children}</div>
    </div>
  )
}
