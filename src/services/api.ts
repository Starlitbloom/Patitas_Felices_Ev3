/* =========================================================
   api — cliente HTTP para hablar con los microservicios.
   Reemplaza a localStorage como fuente de datos (EP3).

   Qué hace en CADA petición:
   1. Arma la URL del microservicio (auth, contacto, reportes...).
   2. Agrega el header "Authorization: Bearer <token>" si hay sesión.
   3. Si el backend responde 401 (token vencido), pide un token nuevo
      a auth-service con el refreshToken y REINTENTA la petición una vez.
      Si tampoco se puede renovar, cierra la sesión (evento
      "patitas:sesion-expirada" que escucha AuthContext).
   4. Si hay error, lanza ApiError con el mismo formato del backend:
      { status, campo, mensaje } → el formulario marca el input con error.
========================================================= */

/**
 * Todas las peticiones entran por el api-gateway (puerto 8080), que las reenvía al microservicio
 * registrado en Eureka: /auth/** → auth-service, /cita/** → cita-service, etc.
 * Se pueden cambiar en el archivo .env (ver .env.example), por ejemplo para llamar directo a un puerto.
 */
export const GATEWAY = import.meta.env.VITE_GATEWAY_URL ?? gatewayPorDefecto()

/**
 * En el computador se llama directo al gateway (http://localhost:8080).
 * Desde un celular en la misma red WiFi (por ejemplo al escanear el QR del carnet, que abre
 * http://192.168.x.x:5173/calificar) "localhost" sería el propio celular: por eso se usa
 * /gateway del mismo servidor de Vite, que reenvía al gateway (ver server.proxy en vite.config.ts).
 */
export function gatewayPorDefecto(hostname = typeof window === 'undefined' ? 'localhost' : window.location.hostname): string {
  const esEsteComputador = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]'
  return esEsteComputador ? 'http://localhost:8080' : `${window.location.origin}/gateway`
}

/** URL base de cada microservicio (a través del gateway). */
export const SERVICIOS = {
  auth: import.meta.env.VITE_AUTH_URL ?? `${GATEWAY}/auth/api/v1`,
  mascota: import.meta.env.VITE_MASCOTA_URL ?? `${GATEWAY}/mascota/api/v1`,
  historial: import.meta.env.VITE_HISTORIAL_URL ?? `${GATEWAY}/historial/api/v1`,
  servicioClinico: import.meta.env.VITE_SERVICIO_CLINICO_URL ?? `${GATEWAY}/servicio-clinico/api/v1`,
  // Microservicio de gestión de citas veterinarias.
  cita: import.meta.env.VITE_CITA_URL ?? `${GATEWAY}/cita/api/v1`,
  // Microservicio de profesionales veterinarios.
  veterinario: import.meta.env.VITE_VETERINARIO_URL ?? `${GATEWAY}/veterinario/api/v1`,
  // Microservicio de novedades de la clínica.
  novedad: import.meta.env.VITE_NOVEDAD_URL ?? `${GATEWAY}/novedad/api/v1`,
  contacto: import.meta.env.VITE_CONTACTO_URL ?? `${GATEWAY}/contacto/api/v1`,
  notificacion: import.meta.env.VITE_NOTIFICACION_URL ?? `${GATEWAY}/notificacion/api/v1`,
  reporte: import.meta.env.VITE_REPORTE_URL ?? `${GATEWAY}/reporte/api/v1`,
} as const

export type Servicio = keyof typeof SERVICIOS

/** Nombre del microservicio para los mensajes de error. */
const NOMBRE_SERVICIO: Record<Servicio, string> = {
  auth: 'auth-service (puerto 8081)',
  mascota: 'mascota-service (puerto 8082)',
  historial: 'historial-service (puerto 8083)',
  servicioClinico: 'servicio-clinico-service (puerto 8084)',
  cita: 'cita-service (puerto 8086)',
  veterinario: 'veterinario-service (puerto 8085)',
  novedad: 'novedad-service (puerto 8087)',
  contacto: 'contacto-service (puerto 8088)',
  notificacion: 'notificacion-service (puerto 8089)',
  reporte: 'report-service (puerto 8090)',
}

/** Claves de localStorage donde se guardan los tokens JWT. */
export const CLAVES_TOKEN = {
  token: 'patitasFelices_token',
  refresh: 'patitasFelices_refreshToken',
} as const

/** Evento que se dispara cuando la sesión venció y no se pudo renovar. */
export const EVENTO_SESION_EXPIRADA = 'patitas:sesion-expirada'

/** Error de la API con el mismo formato que responden los microservicios. */
export class ApiError extends Error {
  status: number
  campo: string | null

  constructor(status: number, campo: string | null, mensaje: string) {
    super(mensaje)
    this.name = 'ApiError'
    this.status = status
    this.campo = campo
  }
}

/* ---------------- Tokens ---------------- */

export function obtenerToken(): string | null {
  return localStorage.getItem(CLAVES_TOKEN.token)
}

export function obtenerRefreshToken(): string | null {
  return localStorage.getItem(CLAVES_TOKEN.refresh)
}

export function guardarTokens(token: string, refreshToken: string): void {
  localStorage.setItem(CLAVES_TOKEN.token, token)
  localStorage.setItem(CLAVES_TOKEN.refresh, refreshToken)
}

export function borrarTokens(): void {
  localStorage.removeItem(CLAVES_TOKEN.token)
  localStorage.removeItem(CLAVES_TOKEN.refresh)
}

/* ---------------- Renovación del token ---------------- */

// Si varias peticiones vencen al mismo tiempo, todas esperan la MISMA renovación
let renovacionEnCurso: Promise<boolean> | null = null

/** Pide un token nuevo a auth-service usando el refreshToken. Devuelve true si lo logró. */
export function renovarToken(): Promise<boolean> {
  if (!renovacionEnCurso) {
    renovacionEnCurso = (async () => {
      const refreshToken = obtenerRefreshToken()
      if (!refreshToken) return false
      try {
        const respuesta = await fetch(`${SERVICIOS.auth}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        })
        if (!respuesta.ok) return false
        const datos = (await respuesta.json()) as { token: string; refreshToken: string }
        guardarTokens(datos.token, datos.refreshToken)
        return true
      } catch {
        return false
      }
    })().finally(() => {
      renovacionEnCurso = null
    })
  }
  return renovacionEnCurso
}

/* ---------------- Petición genérica ---------------- */

export interface OpcionesPeticion {
  metodo?: 'GET' | 'POST' | 'PUT' | 'PATCH'| 'DELETE'
  cuerpo?: unknown
  /** true = no enviar el token (login, registro). */
  sinToken?: boolean
}

/**
 * Hace una petición a un microservicio y devuelve el JSON de la respuesta.
 * Lanza ApiError si el servidor responde con error o no está disponible.
 */
export async function pedir<T>(servicio: Servicio, ruta: string, opciones: OpcionesPeticion = {}, reintento = false): Promise<T> {
  const { metodo = 'GET', cuerpo, sinToken = false } = opciones
  const token = sinToken ? null : obtenerToken()

  const headers: Record<string, string> = {}
  if (cuerpo !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let respuesta: Response
  try {
    respuesta = await fetch(`${SERVICIOS[servicio]}${ruta}`, {
      method: metodo,
      headers,
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    })
  } catch {
    throw new ApiError(0, null, `No se pudo conectar con ${NOMBRE_SERVICIO[servicio]}. Revisa que el microservicio esté encendido.`)
  }

  // El gateway responde 502/503/504 cuando el microservicio está apagado o aún no se registra en Eureka:
  // se trata igual que "no se pudo conectar" (status 0), así la sesión no se cierra por un servicio caído.
  if (respuesta.status === 502 || respuesta.status === 503 || respuesta.status === 504) {
    throw new ApiError(0, null, `No se pudo conectar con ${NOMBRE_SERVICIO[servicio]}. Revisa que el microservicio esté encendido.`)
  }

  // Token vencido: se renueva una vez y se reintenta la misma petición
  if (respuesta.status === 401 && token && !reintento) {
    if (await renovarToken()) return pedir<T>(servicio, ruta, opciones, true)
    borrarTokens()
    window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA))
  }

  if (!respuesta.ok) {
    let campo: string | null = null
    let mensaje = `Error ${respuesta.status} al comunicarse con ${NOMBRE_SERVICIO[servicio]}.`
    try {
      const error = (await respuesta.json()) as { campo?: string | null; mensaje?: string }
      campo = error.campo ?? null
      if (error.mensaje) mensaje = error.mensaje
    } catch {
      // La respuesta de error no traía JSON: se usa el mensaje genérico
    }
    throw new ApiError(respuesta.status, campo, mensaje)
  }

  if (respuesta.status === 204) return undefined as T
  return (await respuesta.json()) as T
}

/* ---------------- Descarga de archivos (PDF) ---------------- */

export interface ArchivoDescargado {
  blob: Blob
  nombre: string
}

/** Lee el nombre del archivo del header Content-Disposition (attachment; filename="carnet-luna.pdf"). */
export function nombreDesdeCabecera(cabecera: string | null, porDefecto: string): string {
  const coincidencia = cabecera?.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i)
  return coincidencia ? decodeURIComponent(coincidencia[1]) : porDefecto
}

/**
 * Igual que pedir(), pero para respuestas que son un archivo (por ejemplo un PDF).
 * Envía el token, lo renueva si venció y, si hay error, lanza ApiError con el mensaje del backend.
 */
export async function pedirArchivo(servicio: Servicio, ruta: string, nombrePorDefecto: string, reintento = false): Promise<ArchivoDescargado> {
  const token = obtenerToken()
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`

  let respuesta: Response
  try {
    respuesta = await fetch(`${SERVICIOS[servicio]}${ruta}`, { headers })
  } catch {
    throw new ApiError(0, null, `No se pudo conectar con ${NOMBRE_SERVICIO[servicio]}. Revisa que el microservicio esté encendido.`)
  }

  if (respuesta.status === 502 || respuesta.status === 503 || respuesta.status === 504) {
    throw new ApiError(0, null, `No se pudo conectar con ${NOMBRE_SERVICIO[servicio]}. Revisa que el microservicio esté encendido.`)
  }

  if (respuesta.status === 401 && token && !reintento) {
    if (await renovarToken()) return pedirArchivo(servicio, ruta, nombrePorDefecto, true)
    borrarTokens()
    window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA))
  }

  if (!respuesta.ok) {
    let campo: string | null = null
    let mensaje = `Error ${respuesta.status} al comunicarse con ${NOMBRE_SERVICIO[servicio]}.`
    try {
      const error = (await respuesta.json()) as { campo?: string | null; mensaje?: string }
      campo = error.campo ?? null
      if (error.mensaje) mensaje = error.mensaje
    } catch {
      // Sin JSON: se usa el mensaje genérico
    }
    throw new ApiError(respuesta.status, campo, mensaje)
  }

  return {
    blob: await respuesta.blob(),
    nombre: nombreDesdeCabecera(respuesta.headers.get('Content-Disposition'), nombrePorDefecto),
  }
}

/** Hace que el navegador descargue el archivo (crea un enlace temporal y lo "clickea"). */
export function guardarArchivo({ blob, nombre }: ArchivoDescargado): void {
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Convierte cualquier error en un texto para mostrar en pantalla. */
export function mensajeDeError(error: unknown): string {
  if (error instanceof ApiError) return error.message
  return 'Ocurrió un error inesperado. Intenta nuevamente.'
}
