/* =========================================================
   recordatoriosService — recordatorios de notificacion-service.

   1. Programados por el personal (página Admin → Recordatorios):
      se elige título, mensaje, fecha y hora y a quién va dirigido.
      Cuando llega la hora, notificacion-service los publica solo
      en la campanita (y por correo si se marca esa opción).
      POST/GET /notificaciones/programados · DELETE /notificaciones/programados/{id}
   2. Automáticos de citas: todos los días a las 09:00 se avisa a quienes
      tienen cita mañana. Con "Enviar ahora" se puede ejecutar en el momento.
      POST /notificaciones/recordatorios/ejecutar?fecha=AAAA-MM-DD
========================================================= */
import { pedir } from './api'

/** A quién se envía el recordatorio. */
export type DestinoRecordatorio = 'TODOS' | 'CLIENTES' | 'PERSONAL' | 'USUARIO'

export const TEXTO_DESTINO: Record<DestinoRecordatorio, string> = {
  TODOS: 'Todos los usuarios',
  CLIENTES: 'Solo clientes',
  PERSONAL: 'Solo personal (admin y recepción)',
  USUARIO: 'Una persona (por correo)',
}

export interface DatosRecordatorio {
  titulo: string
  mensaje: string
  /** "2026-12-20T09:30" (hora de Chile) */
  fechaHora: string
  destino: DestinoRecordatorio
  correoDestinatario?: string
  /** Ruta del sitio a la que lleva el aviso, ej: "/mis-citas" */
  enlace?: string
  enviarCorreo: boolean
}

export interface Recordatorio extends DatosRecordatorio {
  id: number
  enviado: boolean
  fechaEnvio: string | null
  totalDestinatarios: number | null
  creadoPor: string
  fechaCreacion: string
}

export interface ResultadoRecordatoriosCitas {
  fecha: string
  citasDelDia: number
  avisosCreados: number
  correosEnviados?: number
  yaAvisadas?: number
}

export function listarRecordatorios(): Promise<Recordatorio[]> {
  return pedir<Recordatorio[]>('notificacion', '/notificaciones/programados')
}

export function crearRecordatorio(datos: DatosRecordatorio): Promise<Recordatorio> {
  const cuerpo: DatosRecordatorio = {
    ...datos,
    titulo: datos.titulo.trim(),
    mensaje: datos.mensaje.trim(),
    correoDestinatario: datos.destino === 'USUARIO' ? datos.correoDestinatario?.trim() : undefined,
    enlace: datos.enlace?.trim() || undefined,
  }
  return pedir<Recordatorio>('notificacion', '/notificaciones/programados', { metodo: 'POST', cuerpo })
}

export function eliminarRecordatorio(id: number): Promise<void> {
  return pedir<void>('notificacion', `/notificaciones/programados/${id}`, { metodo: 'DELETE' })
}

/** Envía en este momento los recordatorios de las citas de mañana (o de la fecha indicada). */
export function enviarRecordatoriosDeCitas(fecha?: string): Promise<ResultadoRecordatoriosCitas> {
  const consulta = fecha ? `?fecha=${fecha}` : ''
  return pedir<ResultadoRecordatoriosCitas>('notificacion', `/notificaciones/recordatorios/ejecutar${consulta}`, { metodo: 'POST' })
}

/** Valida el formulario igual que el backend. Devuelve { campo: mensaje } con los errores. */
export function validarRecordatorio(d: DatosRecordatorio, ahora = new Date()): Partial<Record<keyof DatosRecordatorio, string>> {
  const errores: Partial<Record<keyof DatosRecordatorio, string>> = {}
  const titulo = d.titulo.trim()
  const mensaje = d.mensaje.trim()
  if (titulo.length < 3 || titulo.length > 80) errores.titulo = 'El título debe tener entre 3 y 80 caracteres.'
  if (mensaje.length < 3 || mensaje.length > 300) errores.mensaje = 'El mensaje debe tener entre 3 y 300 caracteres.'
  if (!d.fechaHora) {
    errores.fechaHora = 'Elige la fecha y la hora.'
  } else if (new Date(d.fechaHora).getTime() < ahora.getTime() - 60_000) {
    errores.fechaHora = 'La fecha y hora no pueden estar en el pasado.'
  }
  if (d.destino === 'USUARIO' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.correoDestinatario?.trim() ?? '')) {
    errores.correoDestinatario = 'Ingresa el correo de la persona.'
  }
  const enlace = d.enlace?.trim() ?? ''
  if (enlace && !enlace.startsWith('/')) errores.enlace = 'El enlace debe ser una ruta del sitio, por ejemplo /mis-citas.'
  return errores
}
