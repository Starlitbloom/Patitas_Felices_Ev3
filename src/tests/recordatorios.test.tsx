/* =========================================================
   Prueba — Recordatorios programados (panel admin)
   Archivos probados: src/services/recordatoriosService.ts y
   src/paginas/admin/RecordatoriosPage.tsx
   notificacion-service simulado con un fetch falso (vi.fn).
========================================================= */
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import RecordatoriosPage from '../paginas/admin/RecordatoriosPage'
import { validarRecordatorio, type DatosRecordatorio, type Recordatorio } from '../services/recordatoriosService'

const json = (status: number, cuerpo: unknown) =>
  new Response(cuerpo === undefined ? null : JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } })

const AHORA = new Date('2026-12-13T10:00:00')

const datos = (cambios: Partial<DatosRecordatorio> = {}): DatosRecordatorio => ({
  titulo: 'Campaña de vacunación',
  mensaje: 'Este sábado vacunamos gratis contra la rabia.',
  fechaHora: '2026-12-13T12:00',
  destino: 'CLIENTES',
  enviarCorreo: false,
  ...cambios,
})

test('validarRecordatorio: acepta datos correctos', () => {
  expect(validarRecordatorio(datos(), AHORA)).toEqual({})
})

test('validarRecordatorio: marca fecha pasada, título corto, correo faltante y enlace inválido', () => {
  const errores = validarRecordatorio(
    datos({ titulo: 'Hi', fechaHora: '2026-12-13T09:00', destino: 'USUARIO', correoDestinatario: '', enlace: 'mis-citas' }),
    AHORA,
  )
  expect(errores.titulo).toBe('El título debe tener entre 3 y 80 caracteres.')
  expect(errores.fechaHora).toBe('La fecha y hora no pueden estar en el pasado.')
  expect(errores.correoDestinatario).toBe('Ingresa el correo de la persona.')
  expect(errores.enlace).toContain('/mis-citas')
})

/* ---------- Página ---------- */

let lista: Recordatorio[]
let fetchFalso: ReturnType<typeof vi.fn>

beforeEach(() => {
  localStorage.clear()
  lista = [
    {
      id: 1,
      ...datos({ fechaHora: '2026-12-01T09:00:00' }),
      titulo: 'Aviso enviado',
      enviado: true,
      fechaEnvio: '2026-12-01T09:00:30',
      totalDestinatarios: 5,
      creadoPor: 'ma.calfileo@duoc.cl',
      fechaCreacion: '2026-11-30T18:00:00',
    },
  ]
  fetchFalso = vi.fn(async (url: RequestInfo | URL, init: RequestInit = {}) => {
    const ruta = String(url).replace(/^.*\/api\/v1/, '')
    const metodo = init.method ?? 'GET'
    if (ruta === '/notificaciones/programados' && metodo === 'GET') return json(200, lista)
    if (ruta === '/notificaciones/programados' && metodo === 'POST') {
      const cuerpo = JSON.parse(String(init.body))
      const creado = { ...cuerpo, id: 2, enviado: false, fechaEnvio: null, totalDestinatarios: null, creadoPor: 'ma.calfileo@duoc.cl', fechaCreacion: '' }
      lista = [creado, ...lista]
      return json(201, creado)
    }
    return json(404, { mensaje: 'No encontrado' })
  })
  vi.stubGlobal('fetch', fetchFalso)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

test('RecordatoriosPage: muestra los enviados y programa uno nuevo para los clientes', async () => {
  render(<RecordatoriosPage />)

  expect(await screen.findByText('Aviso enviado')).toBeInTheDocument()
  expect(screen.getByText('Enviado a 5')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: /Programar recordatorio/ }))
  fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Control anual' } })
  fireEvent.change(screen.getByLabelText('Mensaje'), { target: { value: 'Recuerda el control anual de tu mascota.' } })
  fireEvent.change(screen.getByLabelText('Enlace al hacer clic (opcional)'), { target: { value: '/solicitar-cita' } })
  fireEvent.click(screen.getByRole('button', { name: 'Programar' }))

  expect(await screen.findByText(/Recordatorio "Control anual" programado/)).toBeInTheDocument()
  const post = fetchFalso.mock.calls.find((c) => c[1]?.method === 'POST')!
  const cuerpo = JSON.parse(String(post[1].body))
  expect(cuerpo).toMatchObject({ titulo: 'Control anual', destino: 'CLIENTES', enlace: '/solicitar-cita', enviarCorreo: false })
  expect(cuerpo.correoDestinatario).toBeUndefined()
  expect(await screen.findByText('Pendiente')).toBeInTheDocument()
})
