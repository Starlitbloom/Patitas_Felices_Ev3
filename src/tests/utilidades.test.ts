/* =========================================================
   P22 — Reglas de vacunas y conteos de reportes
   Archivos probados: src/utils/vacunas.ts y src/utils/estadisticas.ts
========================================================= */
import { expect, test } from 'vitest'
import { buscarVacuna, calcularEstadoVacuna, refuerzoPorDefecto } from '../utils/vacunas'
import { contarPor, recortar } from '../utils/estadisticas'
import type { RegistroVacuna } from '../types/mascota'

/** Fecha "AAAA-MM-DD" a partir de hoy sumando días. */
function enDias(dias: number): string {
  const fecha = new Date()
  fecha.setDate(fecha.getDate() + dias)
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const dia = String(fecha.getDate()).padStart(2, '0')
  return `${fecha.getFullYear()}-${mes}-${dia}`
}

test('P22 - VACUNAS Y REPORTES: estado del refuerzo y conteo para los gráficos', () => {
  // Estado de la vacuna según su próximo refuerzo
  expect(calcularEstadoVacuna(enDias(-5))).toBe('atrasada')
  expect(calcularEstadoVacuna(enDias(10))).toBe('proxima')
  expect(calcularEstadoVacuna(enDias(120))).toBe('al-dia')
  expect(refuerzoPorDefecto().slice(0, 4)).toBe(String(new Date().getFullYear() + 1))

  // Buscar una vacuna sin importar mayúsculas
  const aplicadas = [{ vacuna: 'Antirrábica', proximoRefuerzo: '2027-01-01', estado: 'al-dia' }] as RegistroVacuna[]
  expect(buscarVacuna(aplicadas, '  antirrábica ')).toBe(aplicadas[0])
  expect(buscarVacuna(aplicadas, 'Óctuple')).toBeUndefined()

  // Conteo ordenado de mayor a menor (lo usan los gráficos de Reportes)
  const citas = [{ servicio: 'Vacunación' }, { servicio: 'Consulta' }, { servicio: 'Vacunación' }]
  expect(contarPor(citas, (c) => c.servicio)).toEqual([['Vacunación', 2], ['Consulta', 1]])
  expect(recortar('Desparasitación interna', 10)).toBe('Desparasit…')
  expect(recortar('Corto', 10)).toBe('Corto')
})
