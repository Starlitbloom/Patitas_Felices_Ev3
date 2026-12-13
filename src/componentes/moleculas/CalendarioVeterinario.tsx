import { useEffect, useState } from 'react'

interface Props {
  id?: string
  dias: string[]
  value: string
  onChange: (fecha: string) => void
}

const DIAS = [
  'domingo', 'lunes', 'martes', 'miércoles',
  'jueves', 'viernes', 'sábado'
]

function normalizar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

function formatoFecha(fecha: Date) {
  const anio = fecha.getFullYear()
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const dia = String(fecha.getDate()).padStart(2, '0')

  return `${anio}-${mes}-${dia}`
}

export function CalendarioVeterinario({
  id,
  dias,
  value,
  onChange
}: Props) {

  const hoy = formatoFecha(new Date())

  const [mes, setMes] = useState(() => {
    const fecha = value
      ? new Date(`${value}T00:00:00`)
      : new Date()

    return new Date(
      fecha.getFullYear(),
      fecha.getMonth(),
      1
    )
  })

  const diasAtencion = dias.map(normalizar)

  function disponible(fecha: Date) {
    return (
      formatoFecha(fecha) >= hoy &&
      fecha.getDay() >= 1 && fecha.getDay() <= 5 &&
      diasAtencion.includes(
        normalizar(DIAS[fecha.getDay()])
      )
    )
  }

  useEffect(() => {
    const fecha = value
      ? new Date(`${value}T00:00:00`)
      : new Date()

    const diasPermitidos = dias.map(normalizar)

    const valida = (dia: Date) =>
      formatoFecha(dia) >= hoy &&
      dia.getDay() >= 1 && dia.getDay() <= 5 &&
      diasPermitidos.includes(
        normalizar(DIAS[dia.getDay()])
      )

    if (value && valida(fecha)) return

    const siguiente = new Date()
    siguiente.setHours(0, 0, 0, 0)

    for (let i = 0; i < 7; i++) {
      if (valida(siguiente)) {
        const nuevaFecha = formatoFecha(siguiente)

        onChange(nuevaFecha)

        setMes(new Date(
          siguiente.getFullYear(),
          siguiente.getMonth(),
          1
        ))

        return
      }

      siguiente.setDate(siguiente.getDate() + 1)
    }

  }, [dias, value, hoy, onChange])

  const anio = mes.getFullYear()
  const numeroMes = mes.getMonth()

  const primerDia =
    (new Date(anio, numeroMes, 1).getDay() + 6) % 7

  const cantidadDias =
    new Date(anio, numeroMes + 1, 0).getDate()

  const titulo = mes.toLocaleDateString('es-CL', {
    month: 'long',
    year: 'numeric'
  })

  const mesActual = new Date()
  const puedeRetroceder =
    anio > mesActual.getFullYear() ||
    (
      anio === mesActual.getFullYear() &&
      numeroMes > mesActual.getMonth()
    )

  function cambiarMes(cantidad: number) {
    setMes(new Date(anio, numeroMes + cantidad, 1))
  }

  return (
    <div
      id={id}
      className="calendario-veterinario"
      role="group"
      aria-label="Calendario de atención veterinaria"
    >
      <div className="calendario-vet-cabecera">

        <button
          type="button"
          disabled={!puedeRetroceder}
          onClick={() => cambiarMes(-1)}
          aria-label="Mes anterior"
        >
          {'<'}
        </button>

        <strong>{titulo}</strong>

        <button
          type="button"
          onClick={() => cambiarMes(1)}
          aria-label="Mes siguiente"
        >
          {'>'}
        </button>

      </div>

      <div className="calendario-vet-grilla">

        {['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa', 'Do'].map(
          (dia) => (
            <span
              key={dia}
              className="calendario-vet-semana"
            >
              {dia}
            </span>
          )
        )}

        {Array.from({ length: primerDia }, (_, i) => (
          <span key={`vacio-${i}`} />
        ))}

        {Array.from({ length: cantidadDias }, (_, i) => {
          const numero = i + 1
          const fecha = new Date(anio, numeroMes, numero)
          const fechaTexto = formatoFecha(fecha)
          const habilitado = disponible(fecha)
          const seleccionado =
            habilitado && value === fechaTexto

          return (
            <button
              key={fechaTexto}
              type="button"
              disabled={!habilitado}
              aria-pressed={seleccionado}
              aria-label={fecha.toLocaleDateString('es-CL')}
              className={
                `calendario-vet-dia ${
                  seleccionado ? 'seleccionado' : ''
                }`
              }
              onClick={() => {
                if (habilitado) onChange(fechaTexto)
              }}
            >
              {numero}
            </button>
          )
        })}

      </div>

      <div className="calendario-vet-leyenda">
        <span className="dia-habilitado">
          ● Días de atención
        </span>

        <span className="dia-deshabilitado">
          ● No disponible
        </span>

        <span className="dia-seleccionado">
          ● Seleccionado
        </span>
      </div>

    </div>
  )
}