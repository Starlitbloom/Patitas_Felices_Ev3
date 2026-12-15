
/* P13 - Evitar horarios superpuestos */

import { beforeEach, expect, test } from 'vitest'

import {
  crearCita,
  horasOcupadas,
  listarCitas,
  reemplazarCacheCitas
} from '../services/citasService'

import { VETERINARIOS } from '../data/veterinarios'
import { reemplazarCacheVeterinarios } from '../services/veterinariosService'
import {
  datosCitaPrueba,
  siguienteDiaSemana
} from './datos-citas'

beforeEach(() => {
  localStorage.clear()
  reemplazarCacheCitas([])
  // Veterinarios simulados (como si llegaran desde veterinario-service)
  reemplazarCacheVeterinarios(VETERINARIOS)
})

test('P13 - evita reservar citas con horarios superpuestos', () => {

  const cirugia = datosCitaPrueba({
    veterinarioId: 2,
    veterinarioNombre: 'Dr. Matías Contreras',
    servicio: 'Esterilización hembra canina',
    fecha: siguienteDiaSemana(2),
    hora: '10:00'
  })

  const primera = crearCita(cirugia)

  expect(primera.ok).toBe(true)

  expect(
    horasOcupadas(
      cirugia.fecha,
      undefined,
      2,
      cirugia.servicio
    )
  ).toContain('11:00')

  const segunda = crearCita({
    ...cirugia,
    mascota: 'Luna',
    hora: '11:00'
  })

  expect(segunda.ok).toBe(false)
  expect(listarCitas()).toHaveLength(1)
})
