import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { deliverEmail, escapeHtml } from '../_shared/email.ts'
import { hayBloqueo } from '../_shared/blocks.ts'

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const APP_URL = Deno.env.get('APP_URL') ?? 'https://metoonetwork.xyz'
const FROM_EMAIL = Deno.env.get('FROM_EMAIL') ?? 'metoo <onboarding@resend.dev>'

/**
 * Un único webhook sobre `connections` cubre las dos mitades de la conversación:
 *
 * - INSERT  → alguien abre la conversación. Se avisa a la otra persona.
 * - UPDATE  → quien la recibió acepta. Se avisa a quien la abrió.
 *
 * La abre quien busca apoyo (`abre_voluntario` = false) o quien acompaña (true);
 * `seeker_id` y `volunteer_id` son el lado de cada uno, no quién la abrió.
 *
 * Sin la segunda, quien pide apoyo no se entera de que le han aceptado hasta
 * que vuelve a abrir la app por su cuenta, que es justo lo que no va a hacer
 * quien está en mitad de un mal momento.
 */
Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  const payload = await req.json()
  const conexion = payload.record
  const anterior = payload.old_record

  if (!conexion?.id || !conexion?.seeker_id || !conexion?.volunteer_id) {
    return new Response('Missing fields', { status: 400 })
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

  // `type` lo manda el webhook de Supabase; si faltara, la ausencia de
  // `old_record` distingue igualmente un alta de una modificación.
  const esAlta = payload.type ? payload.type === 'INSERT' : !anterior

  if (esAlta && conexion.status === 'pending') {
    return await avisarSolicitud(supabase, conexion)
  }

  if (!esAlta && anterior?.status === 'pending' && conexion.status === 'accepted') {
    return await avisarAceptacion(supabase, conexion)
  }

  return new Response('ok', { status: 200 })
})

/** Solicitud nueva: se avisa a quien la recibe de que alguien le ha escrito. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function avisarSolicitud(supabase: any, conexion: any) {
  const abreVoluntario = conexion.abre_voluntario === true
  const quienAbre = abreVoluntario ? conexion.volunteer_id : conexion.seeker_id
  const destinatario = abreVoluntario ? conexion.seeker_id : conexion.volunteer_id

  if (await hayBloqueo(supabase, quienAbre, destinatario)) {
    return new Response('blocked', { status: 200 })
  }

  const { data: remitente, error: remitenteError } = await supabase
    .from('profiles')
    .select('alias')
    .eq('id', quienAbre)
    .single()

  if (remitenteError) {
    console.error('Remitente not found:', remitenteError)
    return new Response('Sender not found', { status: 200 })
  }

  const { data: { user: receptor }, error: receptorError } =
    await supabase.auth.admin.getUserById(destinatario)
  if (receptorError || !receptor?.email) {
    console.error('Destinatario not found:', receptorError)
    return new Response('No recipient email', { status: 200 })
  }

  const alias = remitente?.alias ?? 'Alguien'
  // El alias lo elige el usuario: se escapa antes de meterlo en el HTML
  const aliasSeguro = escapeHtml(alias)

  // Quien busca apoyo recibe algo más suave: no hay nada que hacer con prisa y
  // no se cuenta el contenido, solo que alguien ha escrito.
  const result = await deliverEmail(supabase, RESEND_API_KEY, {
    to: receptor.email,
    from: FROM_EMAIL,
    recipientUserId: destinatario,
    subject: abreVoluntario
      ? `${alias} te ha escrito en metoo`
      : `${alias} quiere conectar contigo en metoo`,
    html: abreVoluntario
      ? `
      <p>Hola,</p>
      <p><strong>${aliasSeguro}</strong>, que ha pasado por algo parecido, te ha escrito en metoo.</p>
      <p>Entra a la app cuando quieras para aceptar o rechazar. Si no te apetece hablar, puedes rechazar sin más.</p>
      <p><a href="${APP_URL}/dashboard">Ver solicitud →</a></p>
    `
      : `
      <p>Hola,</p>
      <p><strong>${aliasSeguro}</strong> ha pedido contactar contigo en metoo.</p>
      <p>Entra a la app para aceptar o rechazar la solicitud.</p>
      <p><a href="${APP_URL}/dashboard">Ver solicitud →</a></p>
    `,
  })

  if (result.status === 'queued') {
    console.error('Connection email queued for retry:', result.error)
  }

  return new Response('ok', { status: 200 })
}

/** Quien recibió la solicitud ha aceptado: se avisa a quien la abrió. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function avisarAceptacion(supabase: any, conexion: any) {
  const abreVoluntario = conexion.abre_voluntario === true
  const quienAbrio = abreVoluntario ? conexion.volunteer_id : conexion.seeker_id
  const quienAcepta = abreVoluntario ? conexion.seeker_id : conexion.volunteer_id

  // Si acepta respondiendo, `sendMessage` inserta el mensaje antes de marcar la
  // conexión como aceptada. Cuando eso ha pasado, el correo de mensaje nuevo ya
  // cuenta lo mismo: dos avisos seguidos por lo mismo sobrarían.
  const { data: yaEscribio } = await supabase
    .from('messages')
    .select('id')
    .eq('connection_id', conexion.id)
    .eq('sender_id', quienAcepta)
    .limit(1)
    .maybeSingle()

  if (yaEscribio) return new Response('ya avisado por el mensaje', { status: 200 })

  if (await hayBloqueo(supabase, conexion.seeker_id, conexion.volunteer_id)) {
    return new Response('blocked', { status: 200 })
  }

  const { data: acepta, error: aceptaError } = await supabase
    .from('profiles')
    .select('alias')
    .eq('id', quienAcepta)
    .single()

  if (aceptaError) {
    console.error('Perfil de quien acepta not found:', aceptaError)
    return new Response('Acceptor not found', { status: 200 })
  }

  const { data: { user: origen }, error: origenError } =
    await supabase.auth.admin.getUserById(quienAbrio)
  if (origenError || !origen?.email) {
    console.error('Quien abrió not found:', origenError)
    return new Response('No sender email', { status: 200 })
  }

  const alias = acepta?.alias ?? (abreVoluntario ? 'Alguien' : 'Un voluntario')
  const aliasSeguro = escapeHtml(alias)
  const chatUrl = `${APP_URL}/dashboard/chat/${conexion.id}`

  const result = await deliverEmail(supabase, RESEND_API_KEY, {
    to: origen.email,
    from: FROM_EMAIL,
    recipientUserId: quienAbrio,
    subject: abreVoluntario
      ? `${alias} ha aceptado hablar contigo en metoo`
      : `${alias} ha aceptado acompañarte en metoo`,
    html: `
      <p>Hola,</p>
      <p><strong>${aliasSeguro}</strong> ha aceptado tu solicitud. Ya podéis hablar.</p>
      ${abreVoluntario ? '' : '<p>No hay prisa ni forma correcta de empezar: cuenta lo que te apetezca contar.</p>'}
      <p><a href="${chatUrl}">Abrir la conversación →</a></p>
    `,
  })

  if (result.status === 'queued') {
    console.error('Acceptance email queued for retry:', result.error)
  }

  return new Response('ok', { status: 200 })
}
