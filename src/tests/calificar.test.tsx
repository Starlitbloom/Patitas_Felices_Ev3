/* =========================================================
   Prueba — Encuesta de satisfacción (/calificar)
   Archivos probados: src/paginas/CalificarPage.tsx y src/services/encuestasService.ts
   Backend simulado con un fetch falso (vi.fn): veterinarios, servicios y POST /encuestas.
========================================================= */
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import CalificarPage from '../paginas/CalificarPage'
import { preguntasSinResponder } from '../services/encuestasService'

const json = (status: number, cuerpo: unknown) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } })

let fetchFalso: ReturnType<typeof vi.fn>

beforeEach(() => {
  localStorage.clear()
  fetchFalso = vi.fn(async (url: RequestInfo | URL, init: RequestInit = {}) => {
    const ruta = String(url).replace(/^.*\/api\/v1/, '')
    if (ruta.startsWith('/veterinarios')) {
      return json(200, [
        { id: 1, nombre: 'Dra. Paula Vidal', cargo: 'Veterinaria', especies: ['Perro', 'Gato'], horario: '09:00 - 18:00', dias: [] },
        { id: 2, nombre: 'Josefa Medina', cargo: 'Recepcionista', especies: [], horario: '09:00 - 18:00', dias: [] },
      ])
    }
    if (ruta.startsWith('/servicios')) return json(200, [{ id: 1, grupo: 'Consultas', nombre: 'Consulta general', activo: true, especies: [] }])
    if (ruta === '/encuestas' && init.method === 'POST') return json(201, { id: 1, ...JSON.parse(String(init.body)) })
    return json(404, { mensaje: 'No encontrado' })
  })
  vi.stubGlobal('fetch', fetchFalso)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const mostrar = (ruta = '/calificar?mascota=2') =>
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <Routes>
        <Route path="/calificar" element={<CalificarPage />} />
      </Routes>
    </MemoryRouter>,
  )

/** Hace clic en la estrella n de cada una de las 5 preguntas. */
function calificarTodo(n: number) {
  const grupos = screen.getAllByRole('radiogroup')
  for (const g of grupos) {
    fireEvent.click(g.querySelectorAll('button')[n - 1])
  }
}

test('preguntasSinResponder: indica las preguntas sin estrellas', () => {
  expect(preguntasSinResponder({ atencionVeterinario: 5, consulta: 4 })).toEqual(['recepcion', 'instalaciones', 'recomendacion'])
})

test('Calificar: no envía si falta alguna pregunta', async () => {
  mostrar()
  await screen.findByRole('option', { name: 'Dra. Paula Vidal' })

  fireEvent.click(screen.getByRole('button', { name: 'Enviar calificación' }))

  expect(screen.getByRole('alert')).toHaveTextContent('Elige de 1 a 5 estrellas en todas las preguntas.')
  expect(fetchFalso.mock.calls.some((c) => (c[1] as RequestInit | undefined)?.method === 'POST')).toBe(false)
})

test('Calificar: envía las notas con la mascota del QR y muestra el agradecimiento', async () => {
  mostrar()
  await screen.findByRole('option', { name: 'Dra. Paula Vidal' })
  // La recepcionista no aparece en la lista de veterinarios
  expect(screen.queryByRole('option', { name: 'Josefa Medina' })).not.toBeInTheDocument()
  expect(screen.getByText(/Ficha PF-000002/)).toBeInTheDocument()

  fireEvent.change(screen.getByLabelText(/Veterinario\/a que te atendió/), { target: { value: 'Dra. Paula Vidal' } })
  calificarTodo(5)
  fireEvent.change(screen.getByLabelText(/Algo más que quieras contarnos/), { target: { value: 'Muy cariñosos con Luna.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Enviar calificación' }))

  expect(await screen.findByText('¡Gracias por tu opinión!')).toBeInTheDocument()
  const post = fetchFalso.mock.calls.find((c) => (c[1] as RequestInit | undefined)?.method === 'POST')!
  expect(String(post[0])).toContain('/contacto/api/v1/encuestas')
  expect(JSON.parse(String((post[1] as RequestInit).body))).toMatchObject({
    mascotaId: 2,
    veterinario: 'Dra. Paula Vidal',
    atencionVeterinario: 5,
    consulta: 5,
    recepcion: 5,
    instalaciones: 5,
    recomendacion: 5,
    comentario: 'Muy cariñosos con Luna.',
  })
})
