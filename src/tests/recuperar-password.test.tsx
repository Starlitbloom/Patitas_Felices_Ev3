/* =========================================================
   Prueba — "¿Olvidaste tu contraseña?"
   Archivo probado: src/paginas/RecuperarPasswordPage.tsx
   auth-service simulado con un fetch falso (vi.fn):
   1. POST /auth/recuperar  → envía el código de 6 dígitos
   2. POST /auth/restablecer → cambia la contraseña
========================================================= */
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import RecuperarPasswordPage from '../paginas/RecuperarPasswordPage'

const MENSAJE_ENVIO = 'Si el correo está registrado, te enviamos un código de 6 dígitos.'

/** Respuesta JSON como la de los microservicios. */
const json = (status: number, cuerpo: unknown) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } })

let fetchFalso: ReturnType<typeof vi.fn>

beforeEach(() => {
  localStorage.clear()
  fetchFalso = vi.fn(async (url: RequestInfo | URL, init: RequestInit = {}) => {
    const ruta = String(url).replace(/^.*\/api\/v1/, '')
    const cuerpo = init.body ? JSON.parse(String(init.body)) : {}
    if (ruta === '/auth/recuperar') return json(200, { mensaje: MENSAJE_ENVIO })
    if (ruta === '/auth/restablecer') {
      if (cuerpo.codigo !== '482913') return json(400, { status: 400, campo: 'codigo', mensaje: 'Código incorrecto. Te quedan 4 intentos.' })
      return json(200, { mensaje: 'Tu contraseña fue cambiada. Ya puedes iniciar sesión.' })
    }
    return json(404, { mensaje: 'No encontrado' })
  })
  vi.stubGlobal('fetch', fetchFalso)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

/** Página de login falsa que muestra el aviso que llega en el state. */
function LoginFalso() {
  const estado = useLocation().state as { aviso?: string } | null
  return <p>Login: {estado?.aviso}</p>
}

const mostrar = () =>
  render(
    <MemoryRouter initialEntries={['/recuperar']}>
      <Routes>
        <Route path="/recuperar" element={<RecuperarPasswordPage />} />
        <Route path="/login" element={<LoginFalso />} />
      </Routes>
    </MemoryRouter>,
  )

test('Recuperar: con un correo inválido no llama al backend', () => {
  mostrar()
  fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'maria@hotmail.com' } })
  fireEvent.click(screen.getByRole('button', { name: /Enviar código/ }))

  expect(screen.getByText('Solo se aceptan correos @duoc.cl, @profesor.duoc.cl o @gmail.com.')).toBeInTheDocument()
  expect(fetchFalso).not.toHaveBeenCalled()
})

test('Recuperar: pide el código, muestra el error del backend y luego cambia la contraseña', async () => {
  mostrar()

  // Paso 1: pedir el código
  fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'camila.rojas@gmail.com' } })
  fireEvent.click(screen.getByRole('button', { name: /Enviar código/ }))
  expect(await screen.findByText(MENSAJE_ENVIO)).toBeInTheDocument()
  expect(fetchFalso.mock.calls[0][0]).toContain('/auth/recuperar')
  expect(JSON.parse(String(fetchFalso.mock.calls[0][1].body))).toEqual({ correo: 'camila.rojas@gmail.com' })

  // Paso 2: código equivocado → el error aparece en el campo "código"
  fireEvent.change(screen.getByLabelText('Código de 6 dígitos'), { target: { value: '111111' } })
  fireEvent.change(screen.getByLabelText('Contraseña nueva'), { target: { value: 'nueva123' } })
  fireEvent.change(screen.getByLabelText('Repite la contraseña'), { target: { value: 'nueva123' } })
  fireEvent.click(screen.getByRole('button', { name: /Cambiar contraseña/ }))
  expect(await screen.findByText('Código incorrecto. Te quedan 4 intentos.')).toBeInTheDocument()

  // Código correcto → vuelve al login con el aviso
  fireEvent.change(screen.getByLabelText('Código de 6 dígitos'), { target: { value: '482913' } })
  fireEvent.click(screen.getByRole('button', { name: /Cambiar contraseña/ }))
  expect(await screen.findByText(/Tu contraseña fue cambiada/)).toBeInTheDocument()
  const ultima = fetchFalso.mock.calls.at(-1)!
  expect(JSON.parse(String(ultima[1].body))).toEqual({ correo: 'camila.rojas@gmail.com', codigo: '482913', password: 'nueva123' })
})

test('Recuperar: valida el código y que las contraseñas coincidan antes de enviar', async () => {
  mostrar()
  fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'camila.rojas@gmail.com' } })
  fireEvent.click(screen.getByRole('button', { name: /Enviar código/ }))
  await screen.findByText(MENSAJE_ENVIO)

  fireEvent.change(screen.getByLabelText('Código de 6 dígitos'), { target: { value: '12a3' } })
  fireEvent.change(screen.getByLabelText('Contraseña nueva'), { target: { value: 'nueva123' } })
  fireEvent.change(screen.getByLabelText('Repite la contraseña'), { target: { value: 'otra' } })
  fireEvent.click(screen.getByRole('button', { name: /Cambiar contraseña/ }))

  expect(screen.getByText('El código debe tener 6 dígitos.')).toBeInTheDocument()
  expect(screen.getByText('Las contraseñas no coinciden.')).toBeInTheDocument()
  expect(fetchFalso).toHaveBeenCalledTimes(1) // solo la del paso 1
})
