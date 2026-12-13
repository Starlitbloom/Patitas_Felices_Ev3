/* =========================================================
   PATITAS FELICES - EVALUACIÓN 3

   PÁGINA: PERFIL DEL VETERINARIO
   Ruta: /equipo/:id

   Funcionalidades:

   1. Obtener el ID del veterinario desde la URL.
   2. Consultar su información desde Spring Boot.
   3. Mostrar los datos almacenados en MySQL.
   4. Mostrar fotografía o imagen de respaldo.
   5. Informar errores de conexión.
   6. Mostrar el horario de atención del profesional.

   Se mantiene el diseño original de la Evaluación 2.

   Microservicio:
   veterinario-service - Puerto 8085

   Endpoint:
   GET /api/veterinarios/{id}
========================================================= */

import { useEffect, useState } from 'react'
import { CalendarioVeterinario } from '../componentes/moleculas/CalendarioVeterinario'
import '../componentes/moleculas/CalendarioVeterinario.css'
import { useParams, useNavigate } from 'react-router-dom'

import type { Veterinario } from '../types/veterinario'

import {
  consultarVeterinarioApiPorId,
} from '../services/veterinariosService'

import { mensajeDeError } from '../services/api'
import {
  consultarHorariosOcupadosApi
} from '../services/citasApiService'

import {
  fechaLocalHoy,
  HORARIOS_CITAS
} from '../services/citasService'

import { useAuth } from '../context/AuthContext'

import { Boton } from '../componentes/atomos/Boton'
import { EnlaceBoton } from '../componentes/atomos/EnlaceBoton'
import { Etiqueta } from '../componentes/atomos/Etiqueta'


/* =========================================================
   COMPONENTE PRINCIPAL
========================================================= */

export default function DetalleVeterinarioPage() {

  // Obtener el ID desde la dirección de la página.
  // Ejemplo: /equipo/2
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  // Datos del veterinario obtenidos desde MySQL.
  const [veterinario, setVeterinario] =
    useState<Veterinario | null>(null)

  // Indica si se está realizando la consulta.
  const [cargando, setCargando] = useState(true)

  // Guarda los posibles errores de conexión.
  const [error, setError] =
    useState<string | null>(null)

  // Permite volver a consultar el backend.
  const [reintento, setReintento] = useState(0)


/* =====================================================
   ESTADOS DE LA AGENDA DEL VETERINARIO
===================================================== */

const { usuario } = useAuth()

const [fechaAgenda, setFechaAgenda] =
  useState(fechaLocalHoy())

const [horasOcupadas, setHorasOcupadas] =
  useState<string[]>([])

const [cargandoAgenda, setCargandoAgenda] =
  useState(false)

const [errorAgenda, setErrorAgenda] =
  useState('')

const [consultaAgenda, setConsultaAgenda] =
  useState('')


  /* =====================================================
     1. CONSULTAR VETERINARIO DESDE MYSQL

     Se ejecuta al abrir la página o cambiar el ID.

     Ejemplo:
     GET http://localhost:8080/veterinario/api/v1/veterinarios/2
  ===================================================== */

  useEffect(() => {

    let activo = true

    async function cargarVeterinario() {

      setCargando(true)
      setError(null)
      setVeterinario(null)

      // Convertir el identificador recibido a número.
      const veterinarioId = Number(id)

      // Validar que el ID sea correcto.
      if (
        !Number.isSafeInteger(veterinarioId) ||
        veterinarioId <= 0
      ) {
        setCargando(false)
        return
      }

      try {

        // Consultar el registro mediante Spring Boot.
        const datos =
          await consultarVeterinarioApiPorId(
            veterinarioId
          )

        if (!activo) return

        // Guardar la información obtenida de MySQL.
        setVeterinario(datos)

      } catch (errorCapturado) {

        if (!activo) return

        // Mostrar un mensaje si falla la conexión.
        setError(
          mensajeDeError(errorCapturado)
        )

      } finally {

        if (activo) {
          setCargando(false)
        }
      }
    }

    void cargarVeterinario()

    // Evitar actualizar estados al salir de la página.
    return () => {
      activo = false
    }

  }, [id, reintento])

/* =====================================================
   CONSULTAR DISPONIBILIDAD REAL DEL VETERINARIO
===================================================== */

const veterinarioAgendaId = veterinario?.id

const claveAgenda =
  `${veterinarioAgendaId}|${fechaAgenda}`

useEffect(() => {

  let activo = true

  setHorasOcupadas([])
  setErrorAgenda('')
  setConsultaAgenda('')

  if (!veterinarioAgendaId || !fechaAgenda || !usuario) {
    setCargandoAgenda(false)
    return
  }

  const idProfesional = veterinarioAgendaId

  setCargandoAgenda(true)

  async function cargarAgenda() {

    try {

      const horarios =
        await consultarHorariosOcupadosApi(
          idProfesional,
          fechaAgenda
        )

      if (!activo) return

      setHorasOcupadas(horarios)

      setConsultaAgenda(
        `${idProfesional}|${fechaAgenda}`
      )

    } catch (errorCapturado) {

      if (!activo) return

      setHorasOcupadas([])

      setErrorAgenda(
        mensajeDeError(errorCapturado)
      )

    } finally {

      if (activo) {
        setCargandoAgenda(false)
      }

    }

  }

  void cargarAgenda()

  return () => {
    activo = false
  }

}, [veterinarioAgendaId, fechaAgenda, usuario])
  /* =====================================================
     2. IR AL HORARIO DE ATENCIÓN

     Desplaza la página hasta la sección que muestra
     los días y horarios del profesional.
  ===================================================== */

  function irAHorario() {

    document
      .getElementById('agenda-titulo')
      ?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
  }


  /* =====================================================
     3. PANTALLA DE CARGA
  ===================================================== */

  if (cargando) {

    return (
      <main className="equipo-pagina">
        <div className="contenedor text-center">

          <p role="status">
            Cargando perfil del veterinario...
          </p>

        </div>
      </main>
    )
  }


  /* =====================================================
     4. ERROR DE CONEXIÓN
  ===================================================== */

  if (error) {

    return (
      <main className="equipo-pagina">
        <div className="contenedor text-center">

          <h1>No se pudo cargar el perfil</h1>

          <p role="alert">{error}</p>

          <Boton
            onClick={() =>
              setReintento(anterior => anterior + 1)
            }
          >
            Reintentar conexión
          </Boton>

          <div className="mt-4">

            <EnlaceBoton
              to="/equipo"
              variante="secundario"
            >
              ← Volver al equipo
            </EnlaceBoton>

          </div>

        </div>
      </main>
    )
  }


  /* =====================================================
     5. VETERINARIO NO ENCONTRADO

     Se muestra cuando el backend responde HTTP 404
     o cuando el ID de la URL es inválido.
  ===================================================== */

  if (!veterinario) {

    return (
      <main className="equipo-pagina">
        <div className="contenedor text-center">

          <h1>Profesional no encontrado</h1>

          <p>
            No existe un integrante del equipo
            con el identificador "{id}".
          </p>

          <EnlaceBoton
            to="/equipo"
            variante="secundario"
          >
            ← Volver al equipo
          </EnlaceBoton>

        </div>
      </main>
    )
  }


  /* =====================================================
     6. INFORMACIÓN DEL VETERINARIO

     Estos datos provienen de veterinario-service
     y se encuentran almacenados en MySQL.
  ===================================================== */

  const {
    nombre,
    cargo,
    titulo,
    area,
    especies,
    experiencia,
    descripcion,
    dias,
    horario,
    imagen,
    correo,
  } = veterinario

  // Solamente los médicos atienden citas.
  const cargoNormalizado = String(cargo ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')

  const esMedico = /^(medico|medica) veterinari[oa]$/.test(cargoNormalizado)
/* =====================================================
   CALCULAR HORARIOS DE ATENCIÓN
===================================================== */

const diasSemana = [
  'domingo',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado'
]

const fechaSeleccionada =
  new Date(`${fechaAgenda}T00:00:00`)

const diaSeleccionado =
  diasSemana[fechaSeleccionada.getDay()]

const atiendeEseDia = dias.some(
  (dia) => dia.toLowerCase().trim() === diaSeleccionado
)

const rangoHorario = horario.match(
  /^(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})$/
)

const agendaActualizada =
  consultaAgenda === claveAgenda &&
  !cargandoAgenda &&
  !errorAgenda

function horaEnMinutos(hora: string): number {

  const [h, m] = hora.split(':').map(Number)

  return h * 60 + m
}

const horariosDelDia =
  atiendeEseDia && rangoHorario
    ? HORARIOS_CITAS.filter((hora) =>

        horaEnMinutos(hora) >=
          horaEnMinutos(rangoHorario[1]) &&

        horaEnMinutos(hora) + 30 <=
          horaEnMinutos(rangoHorario[2]) &&

        new Date(`${fechaAgenda}T${hora}:00`) >
          new Date()

      )
    : []

function horarioDisponible(hora: string): boolean {

  if (!agendaActualizada) return false

  const inicio = horaEnMinutos(hora)

  const fin = inicio + 30

  return !horasOcupadas.some((ocupada) => {

    const minuto = horaEnMinutos(ocupada)

    return minuto >= inicio && minuto < fin

  })
}
/* =====================================================
   RESERVAR CITA DESDE LA AGENDA
===================================================== */

function reservarHorario(hora: string) {

  if (!usuario || !veterinario) {
    return
  }

  if (!horarioDisponible(hora)) {
    return
  }

  const parametros = new URLSearchParams({

    veterinario: String(veterinario.id),

    fecha: fechaAgenda,

    hora: hora

  })

  navigate(
    `/solicitar-cita?${parametros.toString()}`
  )
}

  /* =====================================================
     7. INTERFAZ DEL PERFIL

     Se conservan las clases CSS originales:
     - equipo-pagina
     - equipo-detalle
     - equipo-detalle-imagen
     - equipo-detalle-datos
     - agenda
  ===================================================== */

  return (

    <main className="equipo-pagina">

      <div className="contenedor">

        {/* Información principal */}

        <article className="equipo-detalle row g-4 align-items-center">

          {/* Fotografía del profesional */}

          <div className="col-12 col-md-5">

            <img
              src={imagen?.trim() || '/img/default-veterinario.png'}
              alt={`Imagen representativa de ${nombre}`}
              className="equipo-detalle-imagen"

              // Utilizar una imagen de respaldo
              // cuando la fotografía no existe.
              onError={(evento) => {

                const elemento = evento.currentTarget

                if (
                  !elemento.src.endsWith('/img/default-veterinario.png')
                ) {
                  elemento.src = '/img/default-veterinario.png'
                }

              }}
            />

          </div>


          {/* Datos del veterinario */}

          <div className="col-12 col-md-7">

            <Etiqueta>{titulo}</Etiqueta>

            <h1>{nombre}</h1>

            <p>{descripcion}</p>

            <ul className="equipo-detalle-datos">

              <li>
                <strong>Área:</strong> {area}
              </li>

              <li>
                <strong>Experiencia:</strong>{' '}
                {experiencia} años
              </li>

              {especies.length > 0 && (

                <li>

                  <strong>Atiende a:</strong>{' '}

                  {especies.join(', ')}

                </li>

              )}

              <li>

                <strong>Días:</strong>{' '}

                {dias.length > 0
                  ? dias.join(', ')
                  : 'No informados'}

              </li>

              <li>

                <strong>Horario:</strong>{' '}

                {horario} hrs

              </li>

              <li>

                <strong>Correo:</strong>{' '}

                {correo}

              </li>

            </ul>


            {/* Botones originales del perfil */}

            <div className="d-flex flex-wrap gap-3 mt-4">

              {esMedico && (

                <Boton onClick={irAHorario}>
                  Ver horario de atención
                </Boton>

              )}

              <EnlaceBoton
                to="/equipo"
                variante="secundario"
              >
                ← Volver al equipo
              </EnlaceBoton>

            </div>

          </div>

        </article>

  {/* =================================================
   8. AGENDA DEL PROFESIONAL

   Los días y horarios provienen de veterinario-service.

   La disponibilidad se consulta mediante cita-service
   utilizando las reservas almacenadas en MySQL.

   Los horarios disponibles permiten acceder al
   formulario de solicitud de citas.
================================================= */}

       {esMedico && (

  <section
    className="agenda"
    aria-labelledby="agenda-titulo"
  >

    <div className="agenda-cabecera">

      <div>

        <h2 id="agenda-titulo">
          Agenda del veterinario
        </h2>

        <p className="agenda-resumen">

          {nombre} atiende los días{' '}

          {dias.length > 0
            ? dias.join(', ')
            : 'pendientes de confirmar'}.

        </p>

        <p>
          <strong>Horario:</strong>{' '}
          {horario} hrs.
        </p>

      </div>

    </div>

    {!usuario ? (

      <div className="text-center mt-4">

        <p>
          Inicia sesión para consultar los horarios
          disponibles del veterinario.
        </p>

      </div>

    ) : (

      <>

        <div className="mt-4 mb-4">

          <label htmlFor="fecha-agenda">
            <strong>Selecciona una fecha:</strong>
          </label>

          <CalendarioVeterinario
  id="fecha-agenda"
  dias={dias}
  value={fechaAgenda}
  onChange={setFechaAgenda}
/>

        </div>

        {cargandoAgenda && (

          <p role="status">
            Consultando disponibilidad...
          </p>

        )}

        {errorAgenda && (

          <p
            className="text-danger"
            role="alert"
          >
            {errorAgenda}
          </p>

        )}

        {agendaActualizada && (

          <>

            {!atiendeEseDia ? (

              <p className="text-center">

                El veterinario no atiende
                durante el día seleccionado.

              </p>

            ) : horariosDelDia.length === 0 ? (

              <p className="text-center">

                No quedan horarios de atención
                para esta fecha.

              </p>

            ) : (

              <div className="row g-3">

                {horariosDelDia.map((hora) => {

                  const disponible =
                    horarioDisponible(hora)

                  return (

                   <div
  key={hora}
  className="col-6 col-md-3"
>

  <button
    type="button"
    disabled={!disponible}
    onClick={() => reservarHorario(hora)}
    className={
      `btn w-100 rounded p-3 text-center ${
        disponible
          ? 'btn-outline-success'
          : 'btn-outline-danger'
      }`
    }
  >

    <strong>{hora} hrs.</strong>

    <div>
      {disponible
        ? 'Reservar'
        : 'Ocupado'}
    </div>

  </button>

</div>
                  )
                })}

              </div>

            )}

            <div className="mt-4">

              <p className="text-success">
                ● Disponible
              </p>

              <p className="text-danger">
                ● Ocupado
              </p>

              <small>

                Disponibilidad referencial para
                consultas de 30 minutos.
                El horario definitivo dependerá
                del servicio seleccionado.

              </small>

            </div>

          </>

        )}

      </>

    )}

  </section>

)}
      
      </div>

    </main>

  )
}
