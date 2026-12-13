/* =========================================================
   Foto de la mascota: la que subió el dueño o, si no tiene,
   el dibujo predeterminado de su especie (el mismo que usa
   el carnet en PDF de report-service).
========================================================= */

/** Dibujo predeterminado según la especie: perro, gato u otros (conejo, ave...). */
export function imagenPorEspecie(especie: string | null | undefined): string {
  const e = (especie ?? '').trim().toLowerCase()
  if (e.startsWith('perr') || e.startsWith('canin')) return '/img/icono-perro.png'
  if (e.startsWith('gat') || e.startsWith('felin')) return '/img/icono-gato.png'
  return '/img/icono-otro.png'
}

/** Foto que se muestra: la de la mascota o la predeterminada de su especie. */
export function imagenDeMascota(imagen: string | null | undefined, especie: string | null | undefined): string {
  return imagen && imagen.trim() ? imagen : imagenPorEspecie(especie)
}
