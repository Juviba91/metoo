// Supabase simulado para las pruebas de humo (e2e/humo.mjs): auth, PostgREST y
// storage con datos de ejemplo (una asociación aprobada, personas de los dos
// lados, una conversación, un encuentro…). Escucha en el 54399.
//
// ES UNA MAQUETA: no aplica permisos (RLS) ni conoce el esquema real, así que
// NO detecta un permiso mal puesto ni una columna que falta en la base. Eso se
// comprueba con supabase/comprobaciones/permisos.sql contra la base de verdad.
// Sirve para ver que las pantallas pintan, no se desbordan ni fallan al hidratar.
import http from 'node:http'
import { readFileSync } from 'node:fs'
// La versión de los textos legales sale del código: si no coincide, todas las
// cuentas rebotan a la pantalla de consentimiento y no se prueba nada más.
const VERSION_LEGAL = /VERSION_TEXTOS_LEGALES\s*=\s*'([^']+)'/.exec(readFileSync(new URL('../lib/legal.ts', import.meta.url), 'utf8'))?.[1]
const ORG = 'aaaaaaaa-0000-0000-0000-00000000000f', ANA = 'aaaaaaaa-0000-0000-0000-00000000000a', BEA = 'aaaaaaaa-0000-0000-0000-00000000000b', CARL = 'aaaaaaaa-0000-0000-0000-00000000000c'
const PSI = 'aaaaaaaa-0000-0000-0000-0000000000b1', NUEVA = 'aaaaaaaa-0000-0000-0000-0000000000e1'
const E1 = 'ffffffff-0000-0000-0000-000000000001', E2 = 'ffffffff-0000-0000-0000-000000000002'
const G1 = 'bbbbbbbb-0000-0000-0000-000000000001', T1 = 'cccccccc-0000-0000-0000-000000000001'
const emails = { [ORG]: 'siette@asociacion.org', [ANA]: 'ana@gmail.com', [BEA]: 'bea@gmail.com', [CARL]: 'carl@gmail.com', [PSI]: 'psico@gmail.com', [NUEVA]: 'info@nueva.org' }
const consent = { consentimiento_version: VERSION_LEGAL, consentimiento_salud_en: '2026-10-14T00:00:00Z', edad_comprobada_en: '2026-10-14T00:00:00Z' }
const perfil = (id, alias, role) => ({ id, alias, role, city: id === ANA ? 'Alcalá de Henares (Madrid)' : null, bio: id === ANA ? 'Mi hija nació a las 29 semanas y llevamos tres semanas en la UCI; estoy agotada y no sé con quién hablar de esto.' : null, is_active: id !== ORG, deleted_at: null, stage: null, support_modes: [], email_notifications_enabled: true, digest_enabled: true, guia_voluntario_leida_en: null, ...consent, profile_hashtags: id === ORG ? [] : [{ hashtag_id: T1, role, hashtags: { id: T1, slug: 'uci-neonatal', label: 'UCI Neonatal' } }] })
const ahora = Date.now(), hace = (min) => new Date(ahora - min * 60000).toISOString()
const en = (dias) => new Date(ahora + dias * 86400000).toISOString()
const db = (uid) => ({
  profiles: [perfil(PSI, 'Laura', 'volunteer'), perfil(ORG, 'siette', 'volunteer'), perfil(ANA, 'Ana', 'seeker'), perfil(BEA, 'Bea', 'volunteer'), perfil(CARL, 'Carl', 'volunteer')],
  hashtags: [{ id: T1, label: 'UCI Neonatal', slug: 'uci-neonatal' }, { id: 'cccccccc-0000-0000-0000-000000000002', label: 'Duelo por un hijo', slug: 'duelo' }],
  organizaciones: [
    { profile_id: ORG, nombre: 'Asociación Siette', nombre_legal: 'Asociación Siette por la Promoción de la Persona', cif: 'G67170340', web: 'https://www.siette.org', email_contacto: 'info@siette.org', descripcion: 'Acompañamos a familias con bebés en la UCI neonatal desde 2018.', slug: 'siette', estado: process.env.ESTADO ?? 'aprobada', verificada_en: hace(9000), solicitada_en: hace(10000), organizacion_temas: [{ hashtags: { label: 'UCI Neonatal' } }], organizacion_equipo: [{ profile_id: PSI }] },
    { profile_id: 'aaaaaaaa-0000-0000-0000-0000000000e2', nombre: 'Fundación Ejemplo', nombre_legal: 'Fundación Ejemplo de Ayuda', cif: 'G12345674', web: null, email_contacto: 'hola@ejemplo.org', descripcion: null, slug: 'ejemplo', estado: 'pendiente', verificada_en: null, solicitada_en: hace(60), organizacion_temas: [{ hashtags: { label: 'Duelo por un hijo' } }], organizacion_equipo: [] },
  ].filter((o) => uid === null || o.profile_id === uid || o.estado === 'aprobada'),
  organizacion_temas: [{ organizacion_id: ORG, hashtag_id: T1 }],
  organizacion_equipo: [{ organizacion_id: ORG, profile_id: PSI, en_perfil: true, unido_en: hace(800), profiles: { alias: 'Laura' }, organizaciones: { nombre: 'Asociación Siette', slug: 'siette', estado: 'aprobada' } }],
  asociaciones_publicas: [{ slug: 'siette', nombre: 'Asociación Siette', nombre_legal: 'Asociación Siette por la Promoción de la Persona', cif: 'G67170340', web: 'https://www.siette.org', email_contacto: 'info@siette.org', descripcion: 'Acompañamos a familias con bebés en la UCI neonatal desde 2018.\nGrupos online y encuentros en Barcelona.', verificada_en: hace(9000), temas: [{ slug: 'uci-neonatal', label: 'UCI Neonatal' }], grupos: [{ id: G1, nombre: 'Familias de la UCI neonatal', descripcion: 'Para quienes tienen o han tenido un bebé en la UCI neonatal.', tema: 'UCI Neonatal', miembros: 4 }], recursos: [{ titulo: 'Teléfono de la Esperanza', url: 'tel:717003717' }, { titulo: 'Guía de derechos en la UCIN', url: 'https://www.siette.org/guia' }], provincia: 'Barcelona', modalidad: 'ambas', seguidores: 12, logo_url: null, busca_voluntarios: true, url_colabora: 'https://www.siette.org/socios', respuesta: 'dias', respuesta_calculada: 'mismo_dia', fijada: { id: 'p1', content: 'Taller de lactancia en la UCI el 15 de enero. Inscripción: https://www.siette.org/taller. ¡Os esperamos!', imagen_url: null, created_at: hace(600) }, encuentros: [{ id: E1, titulo: 'Café de familias de la UCI', empieza_en: en(30), modalidad: 'presencial', plazas: 12, apuntados: 5 }] }],
  grupos: uid === CARL ? [] : [{ id: G1, nombre: 'Familias de la UCI neonatal', descripcion: 'Para quienes tienen o han tenido un bebé en la UCI neonatal: dudas, días malos y lo que nos sirvió.', abierto: true, solicitud: false, aviso: 'El jueves no habrá nadie del equipo por la tarde. El lunes volvemos.', aviso_en: hace(120), bienvenida: 'Bienvenida al grupo. Aquí hablamos con calma; nadie tiene que contar nada que no quiera.', organizacion_id: ORG, organizaciones: { nombre: 'Asociación Siette', organizacion_equipo: [{ profile_id: PSI }] }, hashtags: { label: 'UCI Neonatal' } }],
  grupo_miembros: uid === CARL ? [] : [
    { grupo_id: G1, profile_id: ORG, unido_en: hace(3000), expulsado_en: null, profiles: { alias: 'siette', deleted_at: null } },
    { grupo_id: G1, profile_id: ANA, unido_en: hace(2000), expulsado_en: null, profiles: { alias: 'Ana', deleted_at: null } },
    { grupo_id: G1, profile_id: BEA, unido_en: hace(1000), expulsado_en: null, profiles: { alias: 'Bea', deleted_at: null } },
    { grupo_id: G1, profile_id: PSI, unido_en: hace(800), expulsado_en: null, profiles: { alias: 'Laura', deleted_at: null } }],
  grupo_mensajes: uid === CARL ? [] : [
    { id: 1, grupo_id: G1, autor_id: ORG, contenido: 'Bienvenidas y bienvenidos. Este es un espacio para hablar entre familias que han pasado por la UCI neonatal. Presentaos como queráis.', creado_en: hace(300), oculto_en: null, profiles: { alias: 'siette' } },
    { id: 2, grupo_id: G1, autor_id: ANA, contenido: 'Hola, soy Ana. Mi hija nació a las 29 semanas y llevamos 3 semanas en la UCI.', creado_en: hace(200), oculto_en: null, profiles: { alias: 'Ana' } },
    { id: 5, grupo_id: G1, autor_id: PSI, contenido: 'Hola, soy Laura, psicóloga de la asociación. Estoy por aquí para lo que necesitéis.', creado_en: hace(150), oculto_en: null, profiles: { alias: 'Laura' } },
    { id: 3, grupo_id: G1, autor_id: BEA, contenido: 'Mucho ánimo Ana. Nosotros estuvimos 2 meses. Pregunta por la trabajadora social, nos ayudó con el parking.', creado_en: hace(100), oculto_en: null, profiles: { alias: 'Bea' } },
    ...(uid === ORG ? [{ id: 4, grupo_id: G1, autor_id: BEA, contenido: 'Mensaje con publicidad de una clínica', creado_en: hace(50), oculto_en: hace(40), profiles: { alias: 'Bea' } }] : [])],
  grupo_materiales: uid === CARL ? [] : [
    { id: 'dddddddd-0000-0000-0000-000000000001', grupo_id: G1, autor_id: ORG, titulo: 'Guía de derechos de las familias en la UCI neonatal', url: 'https://www.siette.org/guia-ucin', archivo_path: null, archivo_nombre: null, estado: 'publicado', creado_en: hace(2000), profiles: { alias: 'siette' } },
    { id: 'dddddddd-0000-0000-0000-000000000002', grupo_id: G1, autor_id: BEA, titulo: 'Folleto de lactancia del hospital', url: null, archivo_path: G1 + '/x-folleto.pdf', archivo_nombre: 'folleto-lactancia.pdf', estado: 'publicado', creado_en: hace(1500), profiles: { alias: 'Bea' } },
    ...(uid === ORG || uid === ANA ? [{ id: 'dddddddd-0000-0000-0000-000000000003', grupo_id: G1, autor_id: ANA, titulo: 'Asociación de padres de prematuros', url: 'https://ejemplo.org/prematuros', archivo_path: null, archivo_nombre: null, estado: 'pendiente', creado_en: hace(30), profiles: { alias: 'Ana' } }] : [])],
  grupos_org: [{ organizacion_id: ORG }],
  connections: [{ id: 'eeeeeeee-0000-0000-0000-000000000001', status: 'accepted', seeker_id: ANA, volunteer_id: BEA, seeker_last_read_at: hace(500), volunteer_last_read_at: hace(500), created_at: hace(3000), seeker: { alias: 'Ana', city: 'Madrid', deleted_at: null }, volunteer: { alias: 'Bea', city: 'Sevilla', deleted_at: null } }],
  messages: [
    { id: 'm1', connection_id: 'eeeeeeee-0000-0000-0000-000000000001', sender_id: ANA, content: 'Hola Bea, ¿cómo llevaste las primeras semanas?\nYo estoy agotada.', created_at: hace(60 * 26) },
    { id: 'm2', connection_id: 'eeeeeeee-0000-0000-0000-000000000001', sender_id: BEA, content: 'Hola Ana. Las primeras semanas fueron lo peor: no dormía. Te dejo esto que me sirvió: https://www.ejemplo-de-un-enlace-muy-largo-que-no-deberia-salirse-de-la-burbuja.org/articulo', created_at: hace(30) },
  ],
  mensajes_equipo: [
    { id: 1, usuario_id: ANA, del_equipo: true, contenido: 'Hola, soy Juan, del Equipo de metoo. Me alegra que estés aquí.', creado_en: hace(5000), leido_en: hace(4000) },
    { id: 2, usuario_id: ANA, del_equipo: false, contenido: 'Gracias Juan!', creado_en: hace(4000), leido_en: null },
  ], blocks: [], reports: [], feedback: [], hashtag_suggestions: [], guia_respuestas: [], guia_votos: [], alta_pasos: [], avisos_tema: [], guias_temas: [], guias_publicas: [], email_queue: [], rate_limits: [], push_suscripciones: [], posts: [{ id: 'p1', author_id: ORG, content: 'Taller de lactancia en la UCI el 15 de enero. Inscripción: https://www.siette.org/taller. ¡Os esperamos! #UCI', created_at: hace(600), imagen_url: null, author: { alias: 'siette' }, post_hashtags: [], post_reactions: [] }, { id: 'p2', author_id: ANA, content: 'Hoy ha sido un buen día https://ejemplo.org', created_at: hace(300), imagen_url: null, author: { alias: 'Ana' }, post_hashtags: [], post_reactions: [] }], organizacion_respuestas: uid === ORG ? [{ texto: 'Gracias por escribirnos. Te respondemos en 1-2 días.' }] : [],
})

const encuentro = (uid, id) => ({ id, titulo: id === E1 ? 'Café de familias de la UCI' : 'Videollamada del grupo', descripcion: id === E1 ? 'Un rato para hablar en persona, con merienda.' : null, empieza_en: id === E1 ? en(30) : en(10), duracion_min: 90, modalidad: id === E1 ? 'presencial' : 'online', plazas: id === E1 ? 12 : null, apuntados: process.env.LLENO ? 12 : 5, me_apunte: !process.env.LLENO && uid === ANA && id === E1, organizacion_id: ORG, organizacion: 'Asociación Siette', slug: 'siette', grupo_id: id === E1 ? null : G1, grupo: id === E1 ? null : 'Familias de la UCI neonatal', soy_dueno: uid === ORG || uid === PSI, cancelado: false })
const rpc = (uid, name) => ({
  get_unread_count: uid === ANA ? 1 : 0, get_pending_count: 0, blocked_user_ids: [],
  es_miembro_grupo: uid !== CARL,
  grupos_visibles: [{ id: G1, nombre: 'Familias de la UCI neonatal', descripcion: 'Para quienes tienen o han tenido un bebé en la UCI neonatal: dudas, días malos y lo que nos sirvió.', abierto: true, solicitud: false, pedida: false, hashtag_id: T1, tema: 'UCI Neonatal', organizacion: 'Asociación Siette', miembros: 3, soy_miembro: uid !== CARL, soy_dueno: uid === ORG || uid === PSI, sin_leer: uid === ANA, ultimo_mensaje_en: hace(100) }],
  ficha_grupo: [{ id: G1, nombre: 'Familias de la UCI neonatal', descripcion: 'Para quienes tienen o han tenido un bebé en la UCI neonatal: dudas, días malos y lo que nos sirvió.', abierto: false, solicitud: true, bienvenida: 'Bienvenida al grupo. Aquí hablamos con calma; nadie tiene que contar nada que no quiera.', pedida: process.env.PEDIDA === '1', rechazada: false, tema: 'UCI Neonatal', organizacion: 'Asociación Siette', miembros: 3, invitacion_valida: false }],
  codigo_invitacion_grupo: '3f9a1c7e2b8d4e6f', reportes_de_mi_grupo: [{ id: 'r1', mensaje_id: 4, reason: 'Publicidad o spam', description: null, created_at: hace(45) }],
  marcar_grupo_leido: null, unirse_a_grupo: null, crear_grupo: G1, encuestas_de_grupo: [{ id: 'aaaa0000-0000-0000-0000-000000000e01', pregunta: '¿Qué día os viene mejor para el café?', opciones: ['Martes por la tarde', 'Jueves por la tarde', 'Sábado por la mañana'], votos: uid === ANA ? [1, 3, 0] : [1, 2, 0], total: uid === ANA ? 4 : 3, mi_voto: uid === ANA ? 1 : null, cerrada: false, creada_en: hace(500) }],
  encuentros_visibles: [encuentro(uid, E1), encuentro(uid, E2)],
  ficha_encuentro: [{ ...encuentro(uid, E1), lugar: uid === ANA || uid === ORG ? 'C/ Ferran Valls i Taberner 14, Barcelona' : null, asistentes: uid === ANA || uid === ORG ? ['Ana', 'Bea', 'Mar', 'Laura', 'Xavi'] : null }],
  solicitudes_de_grupo: [{ profile_id: CARL, alias: 'Carl', creada_en: hace(90) }],
  insignias: [{ profile_id: PSI, nombre: 'Asociación Siette', slug: 'siette' }, { profile_id: BEA, nombre: 'Asociación Siette', slug: 'siette' }],
  informe_asociacion: { grupos_activos: 2, personas_ahora: 23, equipo: 2, meses: [{ mes: '2026-10', nuevas_personas: 6, mensajes: 84, personas_que_escriben: 9, encuentros: 1, asistentes: 8 }, { mes: '2026-11', nuevas_personas: 9, mensajes: 132, personas_que_escriben: 14, encuentros: 2, asistentes: 17 }, { mes: '2026-12', nuevas_personas: 8, mensajes: 61, personas_que_escriben: 11, encuentros: 1, asistentes: 5 }], por_tema: [{ tema: 'UCI Neonatal', personas: 19 }, { tema: 'Duelo por un hijo', personas: 4 }], encuestas: 2, votos: 17 },
  solicitar_entrada_grupo: null, responder_solicitud_grupo: null, ajustes_grupo: null, fijar_aviso_grupo: 3, votar_encuesta: null, cerrar_encuesta: null, crear_encuesta_grupo: 'x', apuntarse_encuentro: null, desapuntarse_encuentro: null, cancelar_encuentro: null, crear_encuentro: E1, guardar_recursos: null, mostrar_insignia: null, avisar_riesgo_grupo: null, ficha_equipo: [{ organizacion_id: ORG, nombre: 'Asociación Siette', slug: 'siette', ya_dentro: uid === PSI }], codigo_equipo: '7c1e0f2a9b3d4c5e', unirse_a_equipo: ORG, solicitar_alta_asociacion: 'nueva', actualizar_asociacion: null, revisar_asociacion: null, quitar_del_equipo: null, temas_con_actividad: [{ id: T1, slug: 'uci', label: 'UCI Neonatal', personas: 5, companeros: 0, publicaciones: 0 }, { id: 'zz', slug: 'otro', label: 'Otro', personas: 9, companeros: 0, publicaciones: 0 }], voluntarios_por_tema: [], cifras_ficha: { visitas: 48, clics_web: 7, clics_colabora: 3, seguidores_nuevos: 5, seguidores: 12, conversaciones: 2 }, contar_visita_asociacion: null, he_escrito_guia: false, mi_puesto_espera: process.env.PUESTO ? Number(process.env.PUESTO) : null, apuntarse_espera: null, salir_espera: null,
}[name] ?? null)
const uidDe = (req) => {  const t = (req.headers.authorization || '').replace('Bearer ', ''); try { return JSON.parse(Buffer.from(t.split('.')[1], 'base64url')).sub } catch { return null } }
http.createServer((req, res) => {
  let body = ''; req.on('data', (c) => (body += c)); req.on('end', () => {
    const u = new URL(req.url, 'http://x'), uid = uidDe(req)
    const send = (code, data, headers = {}) => { res.writeHead(code, { 'content-type': 'application/json', ...headers }); res.end(data === undefined ? '' : JSON.stringify(data)) }
    if (u.pathname === '/auth/v1/user') return uid ? send(200, { id: uid, aud: 'authenticated', role: 'authenticated', email: emails[uid], email_confirmed_at: '2026-01-01T00:00:00Z' }) : send(401, { msg: 'no' })
    if (u.pathname.startsWith('/auth/v1/')) return send(200, {})
    if (u.pathname.startsWith('/storage/v1/')) return send(200, { signedURL: '/x' })
    const m = u.pathname.match(/^\/rest\/v1\/(rpc\/)?([a-z_]+)/)
    if (!m) return send(404, {})
    if (m[1]) { console.log('RPC', m[2], body); return send(200, rpc(uid, m[2])) }
    const tabla = m[2]
    if (req.method !== 'GET' && req.method !== 'HEAD') { console.log(req.method, tabla, body); if ((req.headers.accept || '').includes('vnd.pgrst.object')) return send(201, { id: 99 }); return send(201, req.headers.prefer?.includes('return=representation') ? [{ id: 99 }] : undefined) }
    const d = db(uid)
    let filas = d[tabla === 'grupos' && u.searchParams.get('select') === 'organizacion_id' ? 'grupos_org' : tabla] ?? []
    for (const [k, v] of u.searchParams) {
      if (['select', 'order', 'limit', 'offset'].includes(k)) continue
      const [op, ...resto] = v.split('.'); const val = resto.join('.')
      if (op === 'eq') filas = filas.filter((f) => !(k in f) || String(f[k]) === val)
      if (op === 'is' && val === 'null') filas = filas.filter((f) => !(k in f) || f[k] === null)
    }
    if (tabla === 'grupo_mensajes' && u.searchParams.get('order')?.includes('desc')) filas = [...filas].reverse()
    const objeto = (req.headers.accept || '').includes('vnd.pgrst.object')
    const rango = { 'content-range': `0-${Math.max(filas.length - 1, 0)}/${filas.length}` }
    if (req.method === 'HEAD') { res.writeHead(200, rango); return res.end() }
    if (objeto) return filas.length ? send(200, filas[0], rango) : send(406, { code: 'PGRST116', message: 'no rows' })
    return send(200, filas, rango)
  })
}).listen(54399, () => console.log('mock listo'))
