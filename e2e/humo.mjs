// Pruebas de humo en un navegador de verdad: `npm run e2e`.
//
// Arranca el Supabase simulado (e2e/supabase-simulado.mjs) y la app en modo
// desarrollo, y abre las pantallas importantes a 390 px como lo haría cada tipo
// de cuenta. Falla si una pantalla: no responde 200 (o el 404 esperado), lanza
// un error de JavaScript, falla al hidratar, se desborda por los lados o no
// dice lo que tiene que decir.
//
// Lo que NO prueba: permisos ni esquema de la base (el simulado no los tiene).
// Eso, con supabase/comprobaciones/permisos.sql contra la base real.
//
// Necesita Playwright y Chromium (no están en las dependencias del proyecto: se
// toman del sistema; ver `cargarPlaywright`).
import { spawn, execSync } from 'node:child_process'
import { createHmac } from 'node:crypto'
import { createRequire } from 'node:module'

const PUERTO_APP = 3124
const PUERTO_BASE = 54399
const BASE = `http://localhost:${PUERTO_APP}`

const ORG = ['aaaaaaaa-0000-0000-0000-00000000000f', 'siette@asociacion.org']
const ANA = ['aaaaaaaa-0000-0000-0000-00000000000a', 'ana@gmail.com'] // busca apoyo
const BEA = ['aaaaaaaa-0000-0000-0000-00000000000b', 'bea@gmail.com'] // acompaña

/** [nombre, quién, ruta, estado esperado, textos que tiene que decir] */
const PANTALLAS = [
  ['portada', null, '/', 200, ['Busco apoyo', 'Asociaciones que ya están en metoo']],
  ['directorio', null, '/asociaciones', 200, ['Asociación Siette']],
  ['ficha pública', null, '/asociaciones/siette', 200, ['Asociación Siette', 'Compartir', 'Colabora']],
  ['para asociaciones', null, '/asociaciones/alta', 200, ['Para asociaciones']],
  ['enlace corto para asociaciones', null, '/para-asociaciones', 200, ['Para asociaciones']],
  ['por tema', null, '/asociaciones/tema/uci-neonatal', 200, ['Asociaciones de UCI Neonatal']],
  ['por provincia', null, '/asociaciones/provincia/barcelona', 200, ['Asociaciones en Barcelona']],
  ['provincia que no existe', null, '/asociaciones/provincia/narnia', 404, []],
  ['encuentros', null, '/encuentros', 200, ['Encuentros de apoyo']],
  ['encuentros por provincia', null, '/encuentros/barcelona', 200, ['Encuentros de apoyo en Barcelona']],
  ['inicio de quien busca', ANA, '/dashboard', 200, ['Hola, Ana', 'Voluntarios disponibles', 'Te avisamos cuando conteste']],
  ['inicio de quien acompaña', BEA, '/dashboard', 200, ['Hola, Bea', 'Personas que buscan apoyo', 'Cuenta lo práctico que viviste']],
  ['feed', ANA, '/feed', 200, ['Feed de la comunidad', 'Asociaciones que sigo']],
  ['feed de una asociación', ORG, '/feed', 200, ['Imagen']],
  ['chats', ANA, '/dashboard/chats', 200, []],
  ['perfil', ANA, '/dashboard/perfil', 200, []],
  ['encuentros de la app', ANA, '/dashboard/encuentros', 200, []],
  ['panel de la asociación', ORG, '/dashboard/asociacion', 200, ['Completad vuestra ficha', 'Vuestra ficha']],
  ['perfil de la asociación', ORG, '/dashboard/perfil', 200, ['Editar la ficha', 'Respuestas guardadas']],
  ['informe', ORG, '/dashboard/asociacion/informe', 200, ['Actividad de']],
]

function cargarPlaywright() {
  const intentos = [() => createRequire(import.meta.url)('playwright'), () => createRequire(import.meta.url)('playwright-core')]
  try {
    const raiz = execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
    intentos.push(() => createRequire(raiz + '/')('playwright'))
  } catch {
    // sin npm global
  }
  for (const probar of intentos) {
    try {
      return probar()
    } catch {
      // siguiente
    }
  }
  throw new Error('No encuentro Playwright. Instálalo (npm i -g playwright) o usa un entorno que lo traiga.')
}

/** La cookie de sesión que entiende el simulado (JWT firmado con «x»). */
function cookieDe([id, email]) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const h = b64({ alg: 'HS256', typ: 'JWT' })
  const p = b64({ sub: id, email, role: 'authenticated', aud: 'authenticated', exp: 4102444800, iat: 1790000000 })
  const token = `${h}.${p}.${createHmac('sha256', 'x').update(`${h}.${p}`).digest('base64url')}`
  const user = { id, aud: 'authenticated', role: 'authenticated', email, email_confirmed_at: '2026-01-01T00:00:00Z' }
  const sesion = { access_token: token, refresh_token: 'r', expires_at: 4102444800, expires_in: 3600, token_type: 'bearer', user }
  return 'base64-' + Buffer.from(JSON.stringify(sesion)).toString('base64url')
}

async function esperar(url, ms = 120_000) {
  const limite = Date.now() + ms
  while (Date.now() < limite) {
    try {
      await fetch(url)
      return
    } catch {
      await new Promise((r) => setTimeout(r, 1000))
    }
  }
  throw new Error(`No arranca: ${url}`)
}

const procesos = []
function lanzar(cmd, args, env) {
  const p = spawn(cmd, args, { env: { ...process.env, ...env }, stdio: ['ignore', 'ignore', 'inherit'] })
  procesos.push(p)
  return p
}
function pararTodo() {
  for (const p of procesos) p.kill('SIGTERM')
}

async function main() {
  const { chromium } = cargarPlaywright()
  lanzar('node', ['e2e/supabase-simulado.mjs'], {})
  lanzar('node_modules/.bin/next', ['dev', '-p', String(PUERTO_APP)], {
    NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${PUERTO_BASE}`,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: 'x',
    SUPABASE_SERVICE_ROLE_KEY: 'x',
    // Una clave pública de ejemplo: sin ella la invitación a activar avisos no se ofrece.
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM',
  })
  await esperar(`${BASE}/`)

  const navegador = await chromium.launch()
  const fallos = []
  for (const [nombre, quien, ruta, estado, textos] of PANTALLAS) {
    const ctx = await navegador.newContext({ viewport: { width: 390, height: 844 } })
    // Chromium sin pantalla dice que las notificaciones están bloqueadas, y
    // entonces la invitación a activar avisos (con razón) no sale. Aquí se le
    // dice que aún no se ha decidido, como en un móvil de verdad.
    await ctx.addInitScript(() => {
      try {
        Object.defineProperty(Notification, 'permission', { get: () => 'default' })
      } catch {
        // sin Notification
      }
    })
    if (quien) await ctx.addCookies([{ name: 'sb-127-auth-token', value: cookieDe(quien), domain: 'localhost', path: '/' }])
    const pagina = await ctx.newPage()
    const problemas = []
    pagina.on('pageerror', (e) => problemas.push(`error de JavaScript: ${e.message}`))
    pagina.on('console', (m) => {
      if (m.type() === 'error' && /hydrat/i.test(m.text())) problemas.push('fallo al hidratar')
    })
    try {
      const r = await pagina.goto(BASE + ruta, { waitUntil: 'networkidle', timeout: 60_000 })
      if (r?.status() !== estado) problemas.push(`respondió ${r?.status()}, se esperaba ${estado}`)
      // Hasta 5 s por texto: algunas cosas salen cuando el navegador contesta
      // (p. ej. si se pueden activar los avisos), ya con la página «quieta».
      for (const t of textos) {
        const sale = await pagina
          .waitForFunction((x) => document.body.innerText.replace(/\s+/g, ' ').includes(x), t, { timeout: 5000 })
          .then(() => true, () => false)
        if (!sale) problemas.push(`no dice «${t}»`)
      }
      const ancho = await pagina.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
      if (ancho[0] > ancho[1] + 1) problemas.push(`se desborda por los lados (${ancho[0]} px en ${ancho[1]})`)
    } catch (e) {
      problemas.push(`no cargó: ${e.message.split('\n')[0]}`)
    }
    console.log(`${problemas.length ? '✗' : '✓'} ${nombre} (${ruta})${problemas.length ? '\n    ' + problemas.join('\n    ') : ''}`)
    if (problemas.length) fallos.push(nombre)
    await ctx.close()
  }
  await navegador.close()

  console.log(fallos.length ? `\n${fallos.length} de ${PANTALLAS.length} pantallas con problemas.` : `\nLas ${PANTALLAS.length} pantallas, bien.`)
  return fallos.length ? 1 : 0
}

main()
  .then((codigo) => {
    pararTodo()
    process.exit(codigo)
  })
  .catch((e) => {
    console.error(e)
    pararTodo()
    process.exit(1)
  })
