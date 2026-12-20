/**
 * Lo que le falta a una asociación para sacarle partido a metoo, en orden:
 * primero lo que hace que la ficha se vea bien, luego lo que trae gente.
 * Cada paso lleva adónde ir para hacerlo.
 */
export type DatosFicha = {
  logo: boolean
  descripcion: boolean
  provincia: boolean
  colabora: boolean
  publicaciones: number
  grupos: number
  encuentros: number
}

export type Paso = { clave: string; texto: string; href: string; hecho: boolean }

export function pasosFicha(d: DatosFicha): Paso[] {
  return [
    { clave: 'logo', texto: 'Sube vuestro logo', href: '/dashboard/perfil', hecho: d.logo },
    { clave: 'descripcion', texto: 'Contad quiénes sois', href: '/dashboard/perfil', hecho: d.descripcion },
    { clave: 'provincia', texto: 'Indicad vuestra provincia (para salir en Google por provincia)', href: '/dashboard/perfil', hecho: d.provincia },
    { clave: 'colabora', texto: 'Añadid el enlace para colaborar (socios, donaciones)', href: '/dashboard/perfil', hecho: d.colabora },
    { clave: 'publicacion', texto: 'Escribid vuestra primera publicación', href: '/feed', hecho: d.publicaciones > 0 },
    { clave: 'grupo', texto: 'Cread un grupo', href: '/dashboard/grupos/nuevo', hecho: d.grupos > 0 },
    { clave: 'encuentro', texto: 'Convocad un encuentro', href: '/dashboard/encuentros/nuevo', hecho: d.encuentros > 0 },
  ]
}
