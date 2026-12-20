import { filasCifras, type CifrasFicha } from '@/lib/cifras-ficha'

/** Rejilla de cifras de la ficha (panel e informe). */
export function TablaCifrasFicha({ cifras }: { cifras: CifrasFicha }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {filasCifras(cifras).map((f) => (
        <div key={f.etiqueta} className="rounded-xl border border-border p-3">
          <dt className="text-xs text-muted-foreground">{f.etiqueta}</dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums">{f.valor}</dd>
        </div>
      ))}
    </dl>
  )
}
