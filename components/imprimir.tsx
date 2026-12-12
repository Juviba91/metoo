'use client'

/** Imprimir la página (o guardarla en PDF desde el diálogo de imprimir). Fuera del papel con `.no-imprimir`. */
export function Imprimir() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white"
    >
      Imprimir
    </button>
  )
}
