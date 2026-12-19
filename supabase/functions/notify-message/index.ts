import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { deliverEmail, escapeHtml, recortarMensaje } from '../_shared/email.ts'
import { hayBloqueo } from '../_shared/blocks.ts'

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const APP_URL = Deno.env.get('APP_URL') ?? 'https://metoonetwork.xyz'
const FROM_EMAIL = Deno.env.get('FROM_EMAIL') ?? 'metoo <onboarding@resend.dev>'

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  const payload = await req.json()
  const message = payload.record

  if (!message?.connection_id || !message?.sender_id || !message?.content) {
    return new Response('Missing fields', { status: 400 })
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

  const { data: conn } = await supabase
    .from('connections')
    .select('seeker_id, volunteer_id')
    .eq('id', message.connection_id)
    .single()

  if (!conn) return new Response('Connection not found', { status: 200 })

  const recipientId =
    conn.seeker_id === message.sender_id ? conn.volunteer_id : conn.seeker_id

  if (await hayBloqueo(supabase, message.sender_id, recipientId)) {
    return new Response('blocked', { status: 200 })
  }

  const { data: sender, error: senderError } = await supabase
    .from('profiles')
    .select('alias')
    .eq('id', message.sender_id)
    .single()

  if (!sender || senderError) {
    console.error('Sender not found:', senderError)
    return new Response('Sender not found', { status: 200 })
  }

  const { data: { user: recipientUser }, error: recipientError } = await supabase.auth.admin.getUserById(recipientId)
  if (recipientError || !recipientUser?.email) {
    console.error('Recipient not found:', recipientError)
    return new Response('No recipient email', { status: 200 })
  }

  const chatUrl = `${APP_URL}/dashboard/chat/${message.connection_id}`
  const senderAlias = sender.alias ?? 'Alguien'
  // El alias lo elige el usuario: se escapa antes de meterlo en el HTML
  const safeAlias = escapeHtml(senderAlias)
  // El texto lo escribe un usuario: se recorta y se escapa antes de meterlo en el HTML.
  const safeTexto = escapeHtml(recortarMensaje(String(message.content)))

  const result = await deliverEmail(supabase, RESEND_API_KEY, {
    to: recipientUser.email,
    from: FROM_EMAIL,
    recipientUserId: recipientId,
    // El asunto nunca lleva el texto: sale en las notificaciones y en la pantalla
    // de bloqueo. En el cuerpo va después de quién escribe, así la vista previa
    // del buzón enseña el saludo y no el mensaje.
    subject: `${senderAlias} te ha enviado un mensaje en metoo`,
    html: `
      <p>Hola,</p>
      <p><strong>${safeAlias}</strong> te ha enviado un mensaje en metoo:</p>
      <blockquote style="margin:12px 0;padding:10px 14px;border-left:3px solid #a85a34;background:#faf7f5;white-space:pre-wrap">${safeTexto}</blockquote>
      <p><a href="${chatUrl}">Contestar en la conversación →</a></p>
      <p style="color:#888;font-size:12px">No contestes a este correo: la respuesta no le llega a ${safeAlias}. Hazlo desde metoo.</p>
    `,
    // Si el envío falla y pasa a la cola, el texto no se queda guardado en la base.
    htmlAlReintentar: `
      <p>Hola,</p>
      <p><strong>${safeAlias}</strong> te ha enviado un mensaje en metoo.</p>
      <p><a href="${chatUrl}">Leerlo en la conversación →</a></p>
    `,
  })

  if (result.status === 'queued') {
    console.error('Message email queued for retry:', result.error)
  }

  return new Response('ok', { status: 200 })
})
