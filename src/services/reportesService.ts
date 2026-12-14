/* =========================================================
   reportesService — datos del Dashboard y de Reportes desde
   report-service (puerto 8090).
   report-service a su vez consulta por WebClient a auth, mascotas,
   citas, contacto y notificaciones. Si alguno está apagado, esa
   sección llega en null y su nombre aparece en serviciosNoDisponibles.
========================================================= */
import { guardarArchivo, pedir, pedirArchivo } from './api'
import type { Satisfaccion } from './encuestasService'

export interface Conteo {
  nombre: string
  cantidad: number
}

export interface UsuarioReciente {
  id: number
  nombre: string
  correo: string
  comuna: string
  rol: string // "ADMIN" | "RECEPCIONISTA" | "CLIENTE"
  fechaRegistro: string
}

export interface Dashboard {
  usuarios?: { total: number; nuevosEstaSemana: number; ultimosRegistrados: UsuarioReciente[] } | null
  clinica: {
    mascotasRegistradas: number | null
    citasPendientes: number | null
    solicitudesPendientes: number | null
  }
  serviciosNoDisponibles: string[]
}

export interface ReporteCompleto {
  usuarios: {
    total: number
    administradores: number
    recepcionistas: number
    clientes: number
    regionesConUsuarios: number
    conFotoPerfil: number
    nuevosEstaSemana: number
    porRegion: Conteo[]
    topComunas: { comuna: string; region: string; cantidad: number }[]
  } | null
  mascotas: {
    total: number
    conDatosIncompletos: number
    solicitudesPendientes: number | null
    porEstado: { alDia: number; tratamiento: number; pendiente: number }
    porEspecie: Conteo[]
  } | null
  citas: { total: number; pendientes: number; confirmadas: number; canceladas: number; porServicio: Conteo[] } | null
  contacto: Record<string, number> | null
  /** Encuestas de satisfacción (QR del carnet → /calificar). */
  satisfaccion: Satisfaccion | null
  notificaciones: Record<string, number> | null
  serviciosNoDisponibles: string[]
  generadoPor: string
  generadoEn: string
}

export interface Exportacion {
  nombreArchivo: string
  hojas: Record<string, Record<string, unknown>[]>
  serviciosNoDisponibles: string[]
}

export function obtenerDashboard(): Promise<Dashboard> {
  return pedir<Dashboard>('reporte', '/reportes/dashboard')
}

export function obtenerReporteCompleto(): Promise<ReporteCompleto> {
  return pedir<ReporteCompleto>('reporte', '/reportes/completo')
}

export function obtenerExportacion(): Promise<Exportacion> {
  return pedir<Exportacion>('reporte', '/reportes/exportar')
}

/** Reporte general en PDF (solo ADMIN): lo arma report-service con openpdf y se descarga. */
export async function descargarReportePdf(): Promise<void> {
  const hoy = new Date().toISOString().slice(0, 10)
  guardarArchivo(await pedirArchivo('reporte', '/reportes/exportar/pdf', `reporte-patitas-felices-${hoy}.pdf`))
}

/** QR de la encuesta (el mismo del carnet) para mostrarlo en pantalla y escanearlo con el celular. */
export interface QrEncuesta {
  /** Dirección a la que lleva, ej: http://192.168.1.50:5173/calificar?mascota=2 */
  url: string
  /** Imagen PNG como data URL, lista para <img src> o para descargar */
  imagen: string
}

export function obtenerQrEncuesta(mascotaId: number | string): Promise<QrEncuesta> {
  return pedir<QrEncuesta>('reporte', `/reportes/carnet/mascotas/${mascotaId}/qr`)
}

/** Carnet de la mascota en PDF (dueño, admin o recepcionista). Siempre con los datos actuales. */
export async function descargarCarnet(mascotaId: number | string): Promise<void> {
  guardarArchivo(await pedirArchivo('reporte', `/reportes/carnet/mascotas/${mascotaId}`, 'carnet-mascota.pdf'))
}
