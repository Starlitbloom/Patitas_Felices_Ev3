/* =========================================================
   Prueba — Descarga de PDF (carnet de la mascota y reporte)
   Archivo probado: src/services/api.ts (pedirArchivo, nombreDesdeCabecera)
   y src/services/reportesService.ts (descargarCarnet).
========================================================= */
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError, guardarTokens, nombreDesdeCabecera, pedirArchivo } from '../services/api'
import { descargarCarnet, obtenerQrEncuesta } from '../services/reportesService'

beforeEach(() => {
  localStorage.clear()
  guardarTokens('token-1', 'refresh-1')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('nombreDesdeCabecera: lee el nombre del header o usa el de respaldo', () => {
  expect(nombreDesdeCabecera('attachment; filename="carnet-luna.pdf"', 'x.pdf')).toBe('carnet-luna.pdf')
  expect(nombreDesdeCabecera(null, 'respaldo.pdf')).toBe('respaldo.pdf')
})

test('pedirArchivo: envía el token y devuelve el PDF con su nombre', async () => {
  const fetchFalso = vi.fn(async () =>
    new Response('%PDF-1.4', {
      status: 200,
      headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="reporte-patitas-felices-2026-12-13.pdf"' },
    }),
  )
  vi.stubGlobal('fetch', fetchFalso)

  const archivo = await pedirArchivo('reporte', '/reportes/exportar/pdf', 'reporte.pdf')

  expect(archivo.nombre).toBe('reporte-patitas-felices-2026-12-13.pdf')
  expect(await archivo.blob.text()).toBe('%PDF-1.4')
  const [url, init] = fetchFalso.mock.calls[0] as unknown as [string, RequestInit]
  expect(url).toContain('/reporte/api/v1/reportes/exportar/pdf')
  expect((init.headers as Record<string, string>).Authorization).toBe('Bearer token-1')
})

test('pedirArchivo: si la mascota no es del usuario muestra el mensaje del backend', async () => {
  vi.stubGlobal('fetch', vi.fn(async () =>
    new Response(JSON.stringify({ status: 404, campo: 'mascotaId', mensaje: 'No encontramos la mascota o no tienes permiso para verla.' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    }),
  ))

  const error = await pedirArchivo('reporte', '/reportes/carnet/mascotas/99', 'carnet.pdf').catch((e) => e)

  expect(error).toBeInstanceOf(ApiError)
  expect(error.message).toBe('No encontramos la mascota o no tienes permiso para verla.')
})

test('descargarCarnet: pide el carnet de la mascota y lo descarga', async () => {
  vi.stubGlobal('fetch', vi.fn(async () =>
    new Response('%PDF', { status: 200, headers: { 'Content-Disposition': 'attachment; filename="carnet-rocky.pdf"' } }),
  ))
  const crearUrl = vi.fn(() => 'blob:carnet')
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: crearUrl, revokeObjectURL: vi.fn() }))
  const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

  await descargarCarnet(1)

  expect(crearUrl).toHaveBeenCalled()
  expect(clic).toHaveBeenCalled()
  expect((clic.mock.contexts[0] as HTMLAnchorElement).download).toBe('carnet-rocky.pdf')
})

test('obtenerQrEncuesta: pide el QR de la encuesta de la mascota', async () => {
  const fetchFalso = vi.fn(async () =>
    new Response(JSON.stringify({ url: 'http://192.168.1.50:5173/calificar?mascota=2', imagen: 'data:image/png;base64,iVBOR' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
  vi.stubGlobal('fetch', fetchFalso)

  const qr = await obtenerQrEncuesta(2)

  expect(qr.url).toBe('http://192.168.1.50:5173/calificar?mascota=2')
  expect(String((fetchFalso.mock.calls[0] as unknown as [string])[0])).toContain('/reporte/api/v1/reportes/carnet/mascotas/2/qr')
})
