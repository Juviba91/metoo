/** @type {import('next').NextConfig} */
const nextConfig = {
  // `next dev` crearía un AGENTS.md en la raíz cada vez. Las notas del proyecto
  // ya están en CLAUDE.md.
  agentRules: false, // y `agentUpgrade`, abajo: el mismo fichero
  // `unoptimized: true` venía del andamiaje inicial y hacía que el navegador
  // se descargara logo.png entero (512x512, 12 KB) para pintarlo a 28 px en la
  // cabecera. Con la optimización activada, Next lo sirve ya redimensionado y
  // en WebP/AVIF al tamaño real de cada uso.
  experimental: {
    agentUpgrade: false,
    // El material de los grupos se sube por una server action, y el límite por
    // defecto es 1 MB. 5 MB deja sitio a un archivo de 4 (el máximo del
    // almacenamiento) más el resto del formulario, por debajo de los 4,5 MB
    // que acepta Vercel.
    serverActions: {
      bodySizeLimit: '5mb',
    },
    // Las cuatro pestañas son rutas dinámicas, y `staleTimes.dynamic` vale 0
    // por defecto: el router descarta el resultado en cuanto navegas, así que
    // volver a una pestaña que acabas de ver la renderizaba entera en el
    // servidor OTRA VEZ. Ida y vuelta entre Inicio y Chats = dos renders
    // completos, cada uno con su validación de sesión y sus consultas.
    //
    // Con 30 segundos, volver sobre tus pasos es instantáneo y no toca el
    // servidor. Las mutaciones no se quedan atrás: las server actions llaman a
    // revalidatePath, que invalida esta caché para esa ruta.
    staleTimes: {
      dynamic: 30,
      static: 300,
    },
  },
  // Que nadie pueda meter la app dentro de otra web (y engañar a alguien para que
  // pulse algo sin verlo), que el navegador no adivine tipos de archivo, y que al
  // salir a otra web no se mande desde qué página se viene: solo el dominio.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ]
  },
  // Un enlace corto y fácil de dictar para los correos a asociaciones; la
  // página de verdad es /asociaciones/alta.
  async redirects() {
    return [{ source: '/para-asociaciones', destination: '/asociaciones/alta', permanent: true }]
  },
}

export default nextConfig
