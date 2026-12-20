'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { ArrowRight, Heart } from 'lucide-react'
import { HashtagPicker, type HashtagOption } from '@/components/hashtag-picker'
import { completeOnboarding, marcarPasoAlta } from './actions'
import { ConsentimientoCampos } from '@/components/consentimiento-campos'
import { ProfileFieldsPicker } from '@/components/profile-fields-picker'
import { PapelPorTema } from '@/components/papel-por-tema'
import type { Rol } from '@/lib/lados'
import { PASOS_ALTA } from '@/lib/alta'
import { LIMITES } from '@/lib/profile-fields'
import Link from 'next/link'
import { track } from '@vercel/analytics/react'
import { Logo } from '@/components/logo'
import { AREA, CAMPO } from '@/components/ui/campo'
import { MensajeError } from '@/components/ui/mensaje-error'

export function OnboardingWizard({
  suggestions,
  rolInicial = null,
  asociacionesPorTema = {},
}: {
  suggestions: HashtagOption[]
  /** Cuántas asociaciones hay en cada tema (slug → número). */
  asociacionesPorTema?: Record<string, number>
  /** El botón que pulsó en la portada («Busco apoyo» / «Quiero ayudar»). */
  rolInicial?: Rol | null
}) {
  const router = useRouter()
  const [step, setStep] = useState(1)
  const [accepted, setAccepted] = useState(false)
  const [consentSalud, setConsentSalud] = useState(false)
  const [mayorDeEdad, setMayorDeEdad] = useState(false)
  const [role, setRole] = useState<'seeker' | 'volunteer' | null>(rolInicial)
  const [roleConfirmed, setRoleConfirmed] = useState(false)
  const [hashtags, setHashtags] = useState<HashtagOption[]>([])
  // Solo los temas que alguien cambia al otro lado; el resto va con el papel
  // con el que te registras.
  const [roles, setRoles] = useState<Record<string, Rol>>({})
  const rolDe = (id: string): Rol => roles[id] ?? role ?? 'seeker'
  const [alias, setAlias] = useState('')
  const [city, setCity] = useState('')
  const [bio, setBio] = useState('')
  const [stage, setStage] = useState<string | null>(null)
  const [supportModes, setSupportModes] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleFinish() {
    if (!role || hashtags.length === 0 || !alias.trim() || !city.trim()) return
    setLoading(true)
    setError(null)

    const result = await completeOnboarding({
      role,
      hashtags: hashtags.map((h) => ({ ...h, role: rolDe(h.id) })),
      alias,
      city,
      bio,
      stage,
      supportModes,
      aceptaTextos: accepted,
      consentimientoSalud: consentSalud,
      mayorDeEdad,
    })

    if (result.error) {
      setError(result.error)
      setLoading(false)
      return
    }

    track('onboarding_completed', { role: role! })
    setStep(6)
    setLoading(false)
    setTimeout(() => router.push('/dashboard'), 3000)
  }

  // Dónde se queda quien no termina (lib/alta.ts). Llamar a una server action
  // desde el efecto es fire-and-forget: no toca el estado.
  useEffect(() => {
    if (step <= PASOS_ALTA.length) void marcarPasoAlta(step)
  }, [step])

  const totalSteps = PASOS_ALTA.length
  const stepLabels = PASOS_ALTA

  return (
    <div className="w-full max-w-lg">
      <Link href="/" className="mb-8 flex justify-center">
        <Logo showWordmark={false} size={56} />
      </Link>

      {step <= totalSteps && (
        <div className="mb-10">
          <div className="mb-2 flex items-center justify-center gap-2">
            {Array.from({ length: totalSteps }, (_, i) => i + 1).map((s) => (
              <div
                key={s}
                className={`h-1.5 w-10 rounded-full transition-colors ${s <= step ? 'bg-primary' : 'bg-muted'}`}
              />
            ))}
          </div>
          <p className="text-center text-xs text-muted-foreground">
            Paso {step} de {totalSteps} — {stepLabels[step - 1]}
          </p>
        </div>
      )}

      {/* Paso 1 — Rol */}
      {step === 1 && !roleConfirmed && (
        <div>
          {/* Antes: «¿Cómo puedo ayudarte?», que no encaja con quien viene a
              ayudar. Y se dice ya que se puede estar a los dos lados. */}
          <h1 className="mb-2 text-center text-2xl font-bold">¿Qué te trae por aquí?</h1>
          <p className="mb-8 text-center text-muted-foreground">
            Elige lo que mejor te describe ahora. Más adelante puedes estar a los dos lados.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <button
              onClick={() => {
                setRole('seeker')
                setStep(2)
              }}
              className={`rounded-xl border-2 p-6 text-left transition-all hover:border-primary hover:bg-muted/30 ${role === 'seeker' ? 'border-primary bg-muted/30' : 'border-border'}`}
            >
              <div className="mb-3 text-3xl">🤝</div>
              <h3 className="mb-1 font-semibold">Busco apoyo</h3>
              <p className="text-sm text-muted-foreground">
                Quiero conectar con alguien que ha vivido lo mismo
              </p>
            </button>
            <button
              onClick={() => {
                // Igual que «Busco apoyo»: tocar avanza. La pantalla siguiente
                // (qué se espera de un voluntario) tiene su propio «Atrás».
                setRole('volunteer')
                setRoleConfirmed(true)
              }}
              className={`rounded-xl border-2 p-6 text-left transition-all hover:border-primary hover:bg-muted/30 ${role === 'volunteer' ? 'border-primary bg-muted/30' : 'border-border'}`}
            >
              <div className="mb-3 text-3xl">💛</div>
              <h3 className="mb-1 font-semibold">Quiero ayudar</h3>
              <p className="text-sm text-muted-foreground">
                He pasado por algo difícil y quiero acompañar a otros
              </p>
            </button>
          </div>
        </div>
      )}

      {/* Paso 1b — Rol voluntario: qué se espera */}
      {step === 1 && roleConfirmed && role === 'volunteer' && (
        <div>
          <h1 className="mb-2 text-center text-2xl font-bold">Tu rol como voluntario</h1>
          <p className="mb-6 text-center text-muted-foreground">
            Antes de continuar, es importante que esto quede claro
          </p>
          <div className="mb-6 space-y-4 rounded-xl border border-border bg-muted/20 p-5 text-sm leading-relaxed text-muted-foreground">
            <div>
              <p className="mb-1 font-semibold text-foreground">Hablas desde tu experiencia</p>
              <p>
                Compartes cómo lo viviste tú — qué te ayudó, qué fue difícil, qué harías
                diferente. Das recomendaciones prácticas si las tienes. Sin teorías, sin manuales.
              </p>
            </div>
            <div>
              <p className="mb-1 font-semibold text-foreground">No quitas hierro</p>
              <p>
                Aunque a ti ya no te pese, el dolor de la otra persona es real en su momento.
                Escucha sin minimizar ni comparar sufrimientos.
              </p>
            </div>
            <div>
              <p className="mb-1 font-semibold text-foreground">No eres psicólogo</p>
              <p>
                No das diagnósticos ni actúas como terapeuta. Si sientes que alguien necesita ayuda
                profesional, se lo dices con cariño. Si hay peligro, que llame al{' '}
                <strong className="text-foreground">112</strong>.
              </p>
            </div>
            <div>
              <p className="mb-1 font-semibold text-foreground">Cuídate también a ti</p>
              <p>
                Acompañar puede remover cosas. Si en algún momento sientes que no puedes más, está
                bien parar. Tu bienestar importa.
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => setRoleConfirmed(false)} className="flex-1">
              Atrás
            </Button>
            <Button onClick={() => setStep(2)} className="flex-1 gap-2">
              Lo entiendo, continuar <ArrowRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Paso 2 — Temas */}
      {step === 2 && (
        <div>
          <h1 className="mb-2 text-center text-2xl font-bold">
            {role === 'seeker' ? '¿Qué estás viviendo?' : '¿En qué puedes acompañar?'}
          </h1>
          <p className="mb-6 text-center text-muted-foreground">
            Elige tus temas o crea uno nuevo. Pueden ser varios.
          </p>
          <HashtagPicker suggestions={suggestions} selected={hashtags} onChange={setHashtags} />
          {/* Que sepa que no solo hay personas: en su tema también hay
              asociaciones. Seguirlas o escribirles, ya con el perfil hecho. */}
          {(() => {
            const conAsociacion = hashtags.filter((h) => (asociacionesPorTema[h.slug] ?? 0) > 0)
            if (conAsociacion.length === 0) return null
            const total = new Set(conAsociacion.map((h) => h.slug)).size
            const n = conAsociacion.reduce((s, h) => s + (asociacionesPorTema[h.slug] ?? 0), 0)
            return (
              <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                🏛️ En {total === 1 ? `#${conAsociacion[0].label}` : 'tus temas'} también{' '}
                {n === 1 ? 'hay una asociación' : `hay ${n} asociaciones`} en metoo. Al terminar podrás verlas, seguirlas y
                escribirles.
              </p>
            )
          })()}
          {/* Con dos o más temas puede que alguno sea del otro lado: viviste
              unos prematuros y ahora estás en un duelo. Con uno solo, la
              pregunta sobra: es el papel que acabas de elegir. */}
          {hashtags.length > 1 && (
            <PapelPorTema
              temas={hashtags}
              rolDe={rolDe}
              onChange={(id, rol) => setRoles((r) => ({ ...r, [id]: rol }))}
            />
          )}
          <div className="mt-6 flex gap-3">
            <Button
              variant="outline"
              onClick={() => setStep(1)}
              className="flex-1"
            >
              Atrás
            </Button>
            <Button
              onClick={() => setStep(3)}
              disabled={hashtags.length === 0}
              className="flex-1 gap-2"
            >
              Continuar <ArrowRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Paso 3 — Momento y forma de acompañar */}
      {step === 3 && role && (
        <div>
          <h1 className="mb-2 text-center text-2xl font-bold">Tu momento</h1>
          <p className="mb-8 text-center text-muted-foreground">
            Dos preguntas rápidas. Puedes cambiarlas cuando quieras.
          </p>
          <ProfileFieldsPicker
            role={role}
            stage={stage}
            modes={supportModes}
            onStageChange={setStage}
            onModesChange={setSupportModes}
          />
          <div className="mt-8 flex gap-3">
            <Button variant="outline" onClick={() => setStep(2)} className="flex-1">
              Atrás
            </Button>
            <Button onClick={() => setStep(4)} className="flex-1 gap-2">
              Continuar <ArrowRight className="size-4" />
            </Button>
          </div>
          <button
            type="button"
            onClick={() => setStep(4)}
            className="mt-3 w-full text-center text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            Prefiero saltarlo por ahora
          </button>
        </div>
      )}

      {/* Paso 6 — Bienvenida */}
      {step === 6 && (
        <div className="py-8 text-center">
          <div className="mb-6 text-5xl">💛</div>
          {/* Sin «Bienvenido»: no sabemos el género de nadie. Y sin prometer
              que «te conectamos»: aquí no hay emparejamiento, buscas tú. */}
          <h1 className="mb-3 text-2xl font-bold">Ya estás dentro, {alias}</h1>
          <p className="mb-3 text-muted-foreground">
            {role === 'volunteer'
              ? 'Gracias por querer acompañar. Te avisaremos cuando alguien que está pasando por lo que tú viviste quiera hablar contigo. También puedes escribir tú a quien busca apoyo: tendrá que aceptar.'
              : 'En Inicio verás a personas que ya pasaron por lo mismo. Escríbeles cuando quieras. Si alguien te escribe a ti, eres tú quien decide si aceptas.'}
          </p>
          <p className="mb-8 text-sm text-muted-foreground">
            Te hemos dejado un mensaje de bienvenida en Chats.
          </p>
          <p className="text-xs text-muted-foreground">Entrando a metoo...</p>
        </div>
      )}

      {/* Paso 4 — Perfil */}
      {step === 4 && (
        <div>
          <h1 className="mb-2 text-center text-2xl font-bold">Tu perfil</h1>
          <p className="mb-8 text-center text-muted-foreground">
            Elige un nombre de usuario anónimo y dinos dónde estás
          </p>
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium">Nombre de usuario</label>
              <input
                type="text"
                placeholder="Ej: luna_azul, padre_fuerte..."
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                maxLength={LIMITES.alias}
                className={CAMPO}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Tu nombre real nunca se mostrará
              </p>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">Ciudad</label>
              <input
                type="text"
                placeholder="Ej: Barcelona, Madrid, Valencia..."
                value={city}
                onChange={(e) => setCity(e.target.value)}
                maxLength={LIMITES.city}
                className={CAMPO}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">
                {role === 'volunteer' ? 'Tu experiencia (opcional)' : 'Tu situación (opcional)'}
              </label>
              <textarea
                placeholder={
                  role === 'volunteer'
                    ? 'Cuéntanos brevemente qué has vivido y cómo puedes ayudar...'
                    : 'Cuéntanos brevemente qué estás atravesando...'
                }
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={LIMITES.bio}
                rows={3}
                className={AREA}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                {bio.length}/{LIMITES.bio} — se ve en tu perfil, al buscar personas como tú
              </p>
            </div>
          </div>
          <div className="mt-6 flex gap-3">
            <Button variant="outline" onClick={() => setStep(3)} className="flex-1">
              Atrás
            </Button>
            <Button
              onClick={() => setStep(5)}
              disabled={!alias.trim() || !city.trim()}
              className="flex-1 gap-2"
            >
              Continuar <ArrowRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Paso 5 — Normas, edad y consentimiento: lo último, justo antes de
          crear el perfil (ver lib/alta.ts) */}
      {step === 5 && (
        <div>
          <h1 className="mb-2 text-center text-2xl font-bold">Último paso</h1>
          <p className="mb-6 text-center text-muted-foreground">
            Cómo funciona esto, y tu permiso para crear el perfil
          </p>

          <div className="mb-6 space-y-4 rounded-xl border border-border bg-muted/20 p-5 text-sm leading-relaxed text-muted-foreground">
            <div>
              <p className="mb-1 font-semibold text-foreground">Personas reales, no profesionales</p>
              <p>
                Los voluntarios comparten su experiencia vivida, no son psicólogos ni terapeutas, y
                no comprobamos la historia de nadie. Esto no sustituye a tu médico.
              </p>
            </div>
            <div>
              <p className="mb-1 font-semibold text-destructive">Aquí no hay nadie de guardia</p>
              <p>
                Nadie vigila los mensajes y puede que tarden días en contestarte. Si estás en
                peligro o pensando en quitarte la vida, llama al{' '}
                <strong className="text-foreground">024</strong> (gratuito, 24 h) o al{' '}
                <strong className="text-foreground">112</strong>. Escribir aquí no avisa a nadie.
              </p>
            </div>
            <div>
              <p className="mb-1 font-semibold text-foreground">Tu privacidad, la llevas tú</p>
              <p>
                Empiezas con un alias y no hace falta nada más: ni nombre real, ni teléfono, ni
                dónde vives. Si más adelante confías en esa persona y queréis seguir por
                teléfono, es tu decisión y la tomas cuando tú veas.{' '}
                <strong className="text-foreground">
                  Si alguien te lo pide con prisa o insistiendo, eso ya te está diciendo algo
                </strong>
                : puedes bloquear y reportar sin dar explicaciones.
              </p>
            </div>
            <div>
              <p className="mb-1 font-semibold text-foreground">Un espacio de respeto</p>
              <p>
                Aquí todos pasamos por algo difícil. Trato amable siempre, sin presiones ni
                fines comerciales.
              </p>
            </div>
            <div>
              <p className="mb-1 font-semibold text-foreground">Si eres voluntario</p>
              <p>
                Habla desde lo que viviste, sin diagnósticos. Tu participación es libre —
                cuídate también a ti.
              </p>
            </div>
          </div>

          <div className="mb-6">
            <ConsentimientoCampos
              mayorDeEdad={mayorDeEdad}
              onMayorDeEdad={setMayorDeEdad}
              aceptaTextos={accepted}
              onAceptaTextos={setAccepted}
              salud={consentSalud}
              onSalud={setConsentSalud}
            />
          </div>

          <MensajeError className="mb-4 rounded-lg bg-destructive/10 px-3 py-2">{error}</MensajeError>

          <div className="flex gap-3">
            <Button variant="outline" onClick={() => setStep(4)} className="flex-1">
              Atrás
            </Button>
            <Button
              onClick={handleFinish}
              disabled={!mayorDeEdad || !accepted || !consentSalud || loading}
              className="flex-1 gap-2"
            >
              {loading ? 'Guardando...' : 'Entrar a metoo'}
              {!loading && <Heart className="size-4" />}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
