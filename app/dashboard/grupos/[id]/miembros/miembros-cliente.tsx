'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { expulsarDeGrupo, salirDeGrupo } from '../../actions'

export function EnlaceInvitacion({ enlace, abierto }: { enlace: string; abierto: boolean }) {
  const [copiado, setCopiado] = useState(false)
  return (
    <section className="rounded-xl border border-border p-4">
      <h2 className="mb-1 font-semibold">Enlace de invitación</h2>
      <p className="mb-3 text-xs text-muted-foreground">
        {abierto
          ? 'El grupo es abierto, pero con este enlace se llega directo. Pásalo a quien quieras.'
          : 'El grupo es solo con invitación: se entra con este enlace. Pásalo solo a quien quieras dentro.'}
      </p>
      <div className="flex gap-2">
        <input readOnly value={enlace} aria-label="Enlace de invitación" className="min-w-0 flex-1 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs" />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(enlace)
              setCopiado(true)
              setTimeout(() => setCopiado(false), 2000)
            } catch {}
          }}
          className="shrink-0 gap-1.5"
        >
          {copiado ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copiado ? 'Copiado' : 'Copiar'}
        </Button>
      </div>
    </section>
  )
}

export function Expulsar({ grupoId, perfilId, alias }: { grupoId: string; perfilId: string; alias: string }) {
  const router = useRouter()
  const [ocupado, setOcupado] = useState(false)
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={ocupado}
      className="shrink-0"
      onClick={async () => {
        if (!window.confirm(`¿Sacar a ${alias} del grupo? No podrá volver a entrar.`)) return
        setOcupado(true)
        const res = await expulsarDeGrupo(grupoId, perfilId)
        setOcupado(false)
        if (res.error) window.alert(res.error)
        else router.refresh()
      }}
    >
      Sacar
    </Button>
  )
}

export function SalirDelGrupo({ grupoId }: { grupoId: string }) {
  const [ocupado, setOcupado] = useState(false)
  return (
    <Button
      variant="outline"
      disabled={ocupado}
      onClick={async () => {
        if (!window.confirm('¿Salir del grupo? Podrás volver a entrar si es abierto o te invitan.')) return
        setOcupado(true)
        // Si sale bien, la acción redirige a la lista de grupos.
        const res = await salirDeGrupo(grupoId)
        setOcupado(false)
        if (res?.error) window.alert(res.error)
      }}
    >
      Salir del grupo
    </Button>
  )
}
