/* =========================================================
   Prueba — Foto predeterminada según la especie y gateway desde el celular
   Archivos probados: src/utils/imagenMascota.ts y gatewayPorDefecto() de src/services/api.ts
========================================================= */
import { expect, test } from 'vitest'
import { imagenDeMascota, imagenPorEspecie } from '../utils/imagenMascota'
import { gatewayPorDefecto } from '../services/api'

test('imagenDeMascota: usa la foto subida si existe', () => {
  expect(imagenDeMascota('/img/golden.jpg', 'Perro')).toBe('/img/golden.jpg')
  expect(imagenDeMascota('data:image/jpeg;base64,abc', 'Gato')).toBe('data:image/jpeg;base64,abc')
})

test('imagenDeMascota: sin foto usa el dibujo de su especie', () => {
  expect(imagenDeMascota('', 'Perro')).toBe('/img/icono-perro.png')
  expect(imagenDeMascota(null, 'Gato')).toBe('/img/icono-gato.png')
  expect(imagenPorEspecie('Conejo')).toBe('/img/icono-otro.png')
  expect(imagenPorEspecie(undefined)).toBe('/img/icono-otro.png')
})

test('gatewayPorDefecto: en el computador llama directo al gateway', () => {
  expect(gatewayPorDefecto('localhost')).toBe('http://localhost:8080')
  expect(gatewayPorDefecto('127.0.0.1')).toBe('http://localhost:8080')
})

test('gatewayPorDefecto: desde el celular pasa por /gateway del mismo servidor', () => {
  expect(gatewayPorDefecto('192.168.1.50')).toBe(`${window.location.origin}/gateway`)
})
