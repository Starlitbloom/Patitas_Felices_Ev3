/* =========================================================
   encuestasService — encuesta de satisfacción (contacto-service).
   La abre el QR del carnet de la mascota: /calificar?mascota=ID

   POST /encuestas              → público: guarda las notas de 1 a 5 estrellas
   GET  /encuestas/estadisticas → ADMIN: promedios (también llegan en Reportes)
========================================================= */
import { pedir } from './api'

/** Las 5 preguntas, en el orden en que se muestran. */
export const PREGUNTAS_ENCUESTA = [
  { clave: 'atencionVeterinario', texto: '¿Cómo fue la atención del veterinario/a?' },
  { clave: 'consulta', texto: '¿Qué tan satisfecha(o) quedaste con la consulta o servicio?' },
  { clave: 'recepcion', texto: '¿Cómo fue la atención en recepción y al agendar?' },
  { clave: 'instalaciones', texto: '¿Cómo calificas las instalaciones y la limpieza?' },
  { clave: 'recomendacion', texto: '¿Qué tan probable es que nos recomiendes?' },
] as const

export type ClavePregunta = (typeof PREGUNTAS_ENCUESTA)[number]['clave']

/** Texto que acompaña a cada cantidad de estrellas. */
export const TEXTO_ESTRELLAS: Record<number, string> = {
  1: 'Muy mala',
  2: 'Mala',
  3: 'Regular',
  4: 'Buena',
  5: 'Excelente',
}

export interface RespuestaEncuesta extends Record<ClavePregunta, number> {
  mascotaId?: number
  veterinario?: string
  servicio?: string
  comentario?: string
  nombre?: string
}

export interface FilaSatisfaccion {
  nombre: string
  cantidad: number
  promedio: number
}

export interface Satisfaccion {
  total: number
  promedioGeneral: number
  porPregunta: { clave: ClavePregunta; pregunta: string; promedio: number }[]
  distribucion: { estrellas: number; cantidad: number }[]
  porVeterinario: FilaSatisfaccion[]
  porServicio: FilaSatisfaccion[]
  ultimosComentarios: { fecha: string; promedio: number; veterinario: string | null; comentario: string }[]
}

export function responderEncuesta(respuesta: RespuestaEncuesta): Promise<unknown> {
  const texto = (v?: string) => (v && v.trim() ? v.trim() : undefined)
  return pedir('contacto', '/encuestas', {
    metodo: 'POST',
    cuerpo: {
      ...respuesta,
      veterinario: texto(respuesta.veterinario),
      servicio: texto(respuesta.servicio),
      comentario: texto(respuesta.comentario),
      nombre: texto(respuesta.nombre),
    },
  })
}

/** Notas que faltan (preguntas sin estrellas). */
export function preguntasSinResponder(notas: Partial<Record<ClavePregunta, number>>): ClavePregunta[] {
  return PREGUNTAS_ENCUESTA.filter((p) => !notas[p.clave] || notas[p.clave]! < 1 || notas[p.clave]! > 5).map((p) => p.clave)
}
