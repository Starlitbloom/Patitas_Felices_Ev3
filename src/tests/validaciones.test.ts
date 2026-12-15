/* =========================================================
   P20 y P21 — Validaciones de formularios
   Archivo probado: src/utils/validaciones.ts
   Son las mismas funciones que usan registro, login, citas,
   recuperar contraseña y el panel de administración.
========================================================= */
import { expect, test } from 'vitest'
import {
  hayErrores,
  limpiarRun,
  validarCodigo,
  validarConfirmacion,
  validarCorreo,
  validarPassword,
  validarRequerido,
  validarRun,
  validarTelefono,
} from '../utils/validaciones'

test('P20 - VALIDACIÓN: correo y contraseña muestran un mensaje claro según el error', () => {
  // Correo
  expect(validarCorreo('')).toBe('El correo es obligatorio.')
  expect(validarCorreo('sin-arroba')).toBe('Ingresa un correo válido.')
  expect(validarCorreo('ana@hotmail.com')).toContain('Solo se aceptan correos')
  expect(validarCorreo('ana@gmail.com')).toBeNull()
  expect(validarCorreo('  ma.calfileo@duoc.cl ')).toBeNull()

  // Contraseña (4 a 10 caracteres) y confirmación
  expect(validarPassword('')).toBe('La contraseña es obligatoria.')
  expect(validarPassword('123')).toContain('entre 4 y 10')
  expect(validarPassword('12345678901')).toContain('entre 4 y 10')
  expect(validarPassword('clave1')).toBeNull()
  expect(validarConfirmacion('clave1', 'clave2')).toBe('Las contraseñas no coinciden.')
  expect(validarConfirmacion('clave1', 'clave1')).toBeNull()

  // Código de recuperación: 6 dígitos
  expect(validarCodigo('12ab56')).toBe('El código debe tener 6 dígitos.')
  expect(validarCodigo('123456')).toBeNull()
})

test('P21 - VALIDACIÓN: RUN chileno, teléfono y campos obligatorios', () => {
  // RUN con puntos y guion se limpia y se revisa el dígito verificador
  expect(limpiarRun('11.111.111-1')).toBe('111111111')
  expect(validarRun('11.111.111-1')).toBeNull()
  expect(validarRun('11.111.111-2')).toBe('El RUN ingresado no es válido.')
  expect(validarRun('')).toBe('El RUN es obligatorio.')
  expect(validarRun('123')).toContain('entre 7 y 9')

  // Teléfono opcional
  expect(validarTelefono('')).toBeNull()
  expect(validarTelefono('+56912345678')).toBeNull()
  expect(validarTelefono('abc')).toContain('teléfono válido')

  // Mensajes en español con género y número correctos
  expect(validarRequerido('', 'El nombre')).toBe('El nombre es obligatorio.')
  expect(validarRequerido('', 'La región')).toBe('La región es obligatoria.')
  expect(validarRequerido('', 'Los apellidos')).toBe('Los apellidos son obligatorios.')
  expect(validarRequerido('Texto muy largo', 'El nombre', 5)).toBe('El nombre no puede superar los 5 caracteres.')

  // hayErrores sirve para bloquear el envío del formulario
  expect(hayErrores({ correo: null, password: undefined })).toBe(false)
  expect(hayErrores({ correo: 'El correo es obligatorio.' })).toBe(true)
})
