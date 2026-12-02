/**
 * La pastilla terracota de «Equipo» y «Organización»: la misma en Chats, en el
 * chat del grupo y en la lista de miembros.
 */
export function Etiqueta({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-primary px-1.5 py-px text-[10px] font-medium leading-4 text-primary-foreground">{children}</span>
  )
}

/** El punto de «sin leer», el mismo en todas las listas. */
export function PuntoSinLeer() {
  return <span className="size-2.5 shrink-0 rounded-full bg-primary" aria-label="Sin leer" />
}
