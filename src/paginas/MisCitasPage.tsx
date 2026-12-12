/* =========================================================
   PATITAS FELICES - MIS CITAS 

   MI PARTE:
   - Mostrar las citas del usuario conectado.
   - Mostrar mascota, especie, servicio y veterinario.
   - Consultar el estado de cada solicitud.
   - Modificar fecha y hora de citas Pendientes.
   - Cancelar citas Pendientes.
   - Evitar horarios ocupados.
   - Conservar el diseño original de la EV1.
========================================================= */

/* =========================================================
   1. IMPORTACIONES
========================================================= */

import { useEffect, useState } from 'react'

import type {
  CSSProperties,
  FormEvent
} from 'react'

import { Link } from 'react-router-dom'
import '../styles/estilo-mis-citas.css'
import { useAuth } from '../context/AuthContext'

import {
  fechaLocalHoy,
  HORARIOS_CITAS
} from '../services/citasService'

import {
  consultarMisCitasApi,
  actualizarCitaApi,
  cancelarCitaApi
} from '../services/citasApiService'
import type {
  CitaApi,
  EstadoCitaApi,
  NuevaCitaApi
} from '../services/citasApiService'
import { mensajeDeError } from '../services/api'
import { consultarVeterinarioApiPorId } from '../services/veterinariosService'
import { consultarHorariosOcupadosApi } from '../services/citasApiService'
import type { Veterinario } from '../types/veterinario'

/* =========================================================
   2. FORMATEAR FECHA

   Convierte una fecha como 2026-10-27
   a un formato fácil de leer.
========================================================= */
function mostrarFecha(fecha: string): string {

  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return fecha || 'Por confirmar'
  }

  const [anio, mes, dia] = fecha
    .split('-')
    .map(Number)

  const valor = new Date(anio, mes - 1, dia)

  if (
    valor.getFullYear() !== anio ||
    valor.getMonth() !== mes - 1 ||
    valor.getDate() !== dia
  ) {
    return 'Fecha inválida'
  }

  return valor.toLocaleDateString('es-CL', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  })
}

/* =========================================================
   3. OBTENER IMAGEN DE LA MASCOTA
========================================================= */
function imagenMascota(tipo: string): string {

  const nombre = (tipo || '')
    .trim()
    .toLowerCase()

  if (
    ['perro', 'perra', 'canino', 'canina']
      .includes(nombre)
  ) {
    return '/img/icono-perro.png'
  }

  if (
    ['gato', 'gata', 'felino', 'felina']
      .includes(nombre)
  ) {
    return '/img/icono-gato.png'
  }

  return '/img/icono-otro.png'
}


/* =========================================================
   4. MOSTRAR ESPECIE
========================================================= */

function mostrarEspecie(cita: CitaApi): string {

  return cita.tipoMascota === 'Otro'
    ? cita.otraEspecie || 'Otra especie'
    : cita.tipoMascota || 'Mascota'
}

/* =========================================================
   5. MOSTRAR EDAD EN MESES O AÑOS
   Ejemplos:
   0.5  -> 6 meses.
   0.25 -> 3 meses.
   2    -> 2 años.
========================================================= */
function mostrarEdad(edad: number): string {

  if (!Number.isFinite(edad) || edad <= 0) {
    return 'Edad no indicada'
  }

  if (edad < 1) {

    const meses = Math.round(edad * 12)

    return `${meses} ${
      meses === 1 ? 'mes' : 'meses'
    }`
  }

  return `${edad} ${
    edad === 1 ? 'año' : 'años'
  }`
}

/* =========================================================
   6. COLORES DE LOS ESTADOS
   Pendiente -> Amarillo.
   Confirmada -> Verde.
   Completada -> Celeste.
   Cancelada -> Rosado.
========================================================= */
function claseEstado(
  estado: EstadoCitaApi
): string {

  switch (estado) {

    case 'Confirmada':
      return 'estado-confirmada'

    case 'Completada':
      return 'estado-completada'

    case 'Cancelada':
      return 'estado-cancelada'

    default:
      return 'estado-pendiente'
  }
}

/* =========================================================
   7. ORDENAR CITAS
   Mostramos primero las solicitudes
   registradas más recientemente.
========================================================= */
function ordenarCitas(citas: CitaApi[]): CitaApi[] {

  return [...citas].sort((a, b) => {

    const registroA =
      Date.parse(a.fechaRegistro || '') || 0

    const registroB =
      Date.parse(b.fechaRegistro || '') || 0

    if (registroA !== registroB) {
      return registroB - registroA
    }

    return `${b.fecha} ${b.hora}`
      .localeCompare(`${a.fecha} ${a.hora}`)
  })
}

/* =========================================================
   8. COMPONENTE PRINCIPAL MIS CITAS
   useState permite almacenar:
   - Las citas.
   - El filtro de estado.
   - La cita que se está modificando.
   - Los mensajes de error o confirmación.
========================================================= */
export default function MisCitasPage() {

  const { usuario } = useAuth()


  /* -------------------------------------------------------
     CITAS DEL USUARIO
  ------------------------------------------------------- */

  const [citas, setCitas] = useState<CitaApi[]>([])
  const [cargandoCitas, setCargandoCitas] = useState(true)
  const [errorCitas, setErrorCitas] = useState('')
  const [procesando, setProcesando] = useState(false)

  /* -------------------------------------------------------
     FILTRO POR ESTADO
     Por defecto mostramos todas las solicitudes.
  ------------------------------------------------------- */
  const [filtroEstado, setFiltroEstado] =
    useState('Todas')

  /* -------------------------------------------------------
     CITA QUE ESTAMOS MODIFICANDO
  ------------------------------------------------------- */
  const [editandoId, setEditandoId] =
    useState<string | null>(null)


  /* -------------------------------------------------------
     NUEVA FECHA Y HORA
  ------------------------------------------------------- */

  const [nuevaFecha, setNuevaFecha] =
    useState('')

  const [nuevaHora, setNuevaHora] =
    useState('')

  const [errorEdicion, setErrorEdicion] =
    useState('')


  /* -------------------------------------------------------
     CONFIRMACIÓN PARA CANCELAR
  ------------------------------------------------------- */

  const [cancelandoId, setCancelandoId] =
    useState<string | null>(null)

  /* -------------------------------------------------------
     MENSAJES AL USUARIO
  ------------------------------------------------------- */
  const [mensaje, setMensaje] =
    useState('')

  const [mensajeEsError, setMensajeEsError] =
    useState(false)

  /* =====================================================
     9. CARGAR CITAS DEL USUARIO
  ===================================================== */
  // Este filtro evita mostrar otras cuentas en pantalla. En producción, el
  // backend también debe impedir consultar datos ajenos (no basta el filtro).
  function soloCitasUsuario(lista: CitaApi[], correo: string): CitaApi[] {
    const buscado = correo.trim().toLowerCase()
    return lista.filter(
      (cita) => cita.correoUsuario?.trim().toLowerCase() === buscado
    )
  }

  useEffect(() => {
    let activo = true

    if (!usuario) {
      setCitas([])
      setCargandoCitas(false)
      return () => { activo = false }
    }

    setCargandoCitas(true)
    setErrorCitas('')
    void consultarMisCitasApi()
      .then((lista) => {
        if (activo) {
          setCitas(ordenarCitas(soloCitasUsuario(lista, usuario.correo)))
        }
      })
      .catch((error: unknown) => {
        if (activo) setErrorCitas(mensajeDeError(error))
      })
      .finally(() => {
        if (activo) setCargandoCitas(false)
      })

    return () => { activo = false }
  }, [usuario?.correo])

  /* =====================================================
     10. RECARGAR CITAS DE MYSQL
  ===================================================== */
  /* =====================================================
     11. FILTRAR CITAS POR ESTADO
     Ejemplos:
     Todas.
     Pendiente.
     Confirmada.
     Completada.
     Cancelada.
  ===================================================== */
  const citasVisibles = citas.filter(
    (cita) =>
      filtroEstado === 'Todas' ||
      (cita.estado || 'Pendiente') === filtroEstado
  )


  /* =====================================================
     12. ABRIR MODIFICACIÓN
     Solo permitimos modificar solicitudes Pendientes.
  ===================================================== */
  function abrirEdicion(cita: CitaApi) {

    if (cita.estado !== 'Pendiente') {
      return
    }

    setEditandoId(String(cita.id))

    setNuevaFecha(cita.fecha || '')

    setNuevaHora((cita.hora || '').slice(0, 5))

    setErrorEdicion('')

    setMensaje('')

    setCancelandoId(null)
  }
  /* =====================================================
     13. CERRAR MODIFICACIÓN
  ===================================================== */
  function cerrarEdicion() {

    setEditandoId(null)

    setNuevaFecha('')

    setNuevaHora('')

    setErrorEdicion('')
  }

  /* =====================================================
     14. OBTENER CITA QUE ESTAMOS EDITANDO
  ===================================================== */

  const citaEditando = citas.find(
    (cita) =>
      String(cita.id) === editandoId
  )
  /* =====================================================
     15. CONSULTAR HORAS NO DISPONIBLES
  ===================================================== */
  // Mientras cita-service no tenga GET /disponibilidad, el selector solo
  // bloquea horas pasadas. La validación definitiva debe hacerla el servidor.
  // Disponibilidad real del profesional seleccionado.
  const [disponibilidad, setDisponibilidad] = useState<{
    clave: string
    veterinario: Veterinario
    ocupadas: string[]
  } | null>(null)

  const [errorDisponibilidad, setErrorDisponibilidad] = useState('')

  const claveDisponibilidad = `${editandoId}|${nuevaFecha}`

  useEffect(() => {
    let activo = true

    setDisponibilidad(null)
    setErrorDisponibilidad('')

    if (!citaEditando || !nuevaFecha) return

    const id = citaEditando.veterinarioId

    if (id == null) {
      setErrorDisponibilidad('Contacta con la clinica para modificar una cita sin profesional asignado.')
      return
    }

    async function cargarDisponibilidad() {
      try {
        const veterinario = await consultarVeterinarioApiPorId(Number(id))

        if (!veterinario) {
          throw new Error('No se encontro el veterinario de esta cita.')
        }

        const ocupadas = await consultarHorariosOcupadosApi(
          Number(id),
          nuevaFecha
        )

        if (activo) {
          setDisponibilidad({
            clave: claveDisponibilidad,
            veterinario,
            ocupadas
          })
        }
      } catch (error: unknown) {
        if (activo) {
          setErrorDisponibilidad(mensajeDeError(error))
        }
      }
    }

    void cargarDisponibilidad()

    return () => {
      activo = false
    }
  }, [citaEditando, nuevaFecha, claveDisponibilidad])

  const datosDisponibilidad =
    disponibilidad?.clave === claveDisponibilidad
      ? disponibilidad
      : null

  const veterinarioEdicion = datosDisponibilidad?.veterinario

  const diasSemana = [
    'Domingo', 'Lunes', 'Martes', 'Miércoles',
    'Jueves', 'Viernes', 'Sábado'
  ]

  const normalizarDia = (dia: string) =>
    dia.trim().normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()

  const atiendeFecha = (fecha: string): boolean => {
    if (!veterinarioEdicion || !fecha) return false

    const dia = new Date(`${fecha}T12:00:00`).getDay()

    return veterinarioEdicion.dias.some(
      (d) => normalizarDia(d) === normalizarDia(diasSemana[dia])
    )
  }

  const minutos = (hora: string): number => {
    const [h, m] = hora.split(':').map(Number)
    return h * 60 + m
  }

  const duracion = Math.max(
    1,
    citaEditando?.duracionMinutos || 60
  )

  // Generar fechas segun los dias de atencion del veterinario.
  const fechasDisponibles: string[] = []

  if (veterinarioEdicion) {
    const hoy = new Date()

    for (let i = 0; i <= 90; i++) {
      const dia = new Date(
        hoy.getFullYear(),
        hoy.getMonth(),
        hoy.getDate() + i
      )

      const fecha = `${dia.getFullYear()}-${String(dia.getMonth() + 1).padStart(2, '0')}-${String(dia.getDate()).padStart(2, '0')}`

      if (atiendeFecha(fecha)) {
        fechasDisponibles.push(fecha)
      }
    }
  }

  if (nuevaFecha && nuevaFecha >= fechaLocalHoy() &&
      atiendeFecha(nuevaFecha) &&
      !fechasDisponibles.includes(nuevaFecha)) {
    fechasDisponibles.push(nuevaFecha)
    fechasDisponibles.sort()
  }

  const horasDisponibles = HORARIOS_CITAS.filter((hora) => {
    if (!datosDisponibilidad || !veterinarioEdicion || !citaEditando) return false

    if (nuevaFecha < fechaLocalHoy()) return false
    if (!atiendeFecha(nuevaFecha)) return false

    const rango = veterinarioEdicion.horario.match(
      /(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})/
    )

    if (!rango) return false

    const inicio = minutos(hora)
    const fin = inicio + duracion

    if (inicio < minutos(rango[1]) || fin > minutos(rango[2])) {
      return false
    }

    if (
      nuevaFecha === fechaLocalHoy() &&
      hora <= new Date().toTimeString().slice(0, 5)
    ) {
      return false
    }

    // Excluir los minutos correspondientes a la propia reserva.
    const mismaFecha = nuevaFecha === citaEditando.fecha
    const inicioOriginal = minutos(citaEditando.hora)
    const finOriginal = inicioOriginal + duracion

    return !datosDisponibilidad.ocupadas.some((ocupada) => {
      const minuto = minutos(ocupada)

      if (
        mismaFecha &&
        minuto >= inicioOriginal &&
        minuto < finOriginal
      ) {
        return false
      }

      return minuto >= inicio && minuto < fin
    })
  })


  /* =====================================================
     16. GUARDAR MODIFICACIÓN
  ===================================================== */
  async function guardarCambios(
    evento: FormEvent<HTMLFormElement>
  ) {

    evento.preventDefault()

    setErrorEdicion('')

    /* -----------------------------------------
       Comprobar que la cita exista,
       pertenezca al usuario y esté Pendiente.
    ----------------------------------------- */
    if (
      !usuario ||
      !citaEditando ||
      citaEditando.estado !== 'Pendiente' ||
      (
        citaEditando.correoUsuario ||
        citaEditando.correo ||
        ''
      ).toLowerCase() !== usuario.correo.toLowerCase()
    ) {

      setErrorEdicion(
        'No puedes modificar esta solicitud.'
      )

      return
    }


    /* -----------------------------------------
       Validar fecha obligatoria.
    ----------------------------------------- */

    if (!nuevaFecha) {

      setErrorEdicion(
        'Selecciona una nueva fecha.'
      )

      return
    }


    /* -----------------------------------------
       Impedir fechas pasadas.
    ---------------------------------------- */
    if (nuevaFecha < fechaLocalHoy()) {

      setErrorEdicion(
        'La fecha no puede ser anterior a hoy.'
      )

      return
    }

    /* -----------------------------------------
       Validar hora obligatoria.
    ----------------------------------------- */
    if (!nuevaHora) {

      setErrorEdicion(
        'Selecciona una nueva hora.'
      )

      return
    }

    /* -----------------------------------------
       Comprobar disponibilidad.
    ----------------------------------------- */
    if (
      
    !horasDisponibles.some((hora) => hora === nuevaHora)

    ) {

      setErrorEdicion(
        'Esta hora no está disponible para el servicio seleccionado.'
      )

      return
    }

    const cambios: NuevaCitaApi = {
      dueno: citaEditando.dueno,
      propietario: citaEditando.propietario,
      correo: citaEditando.correo,
      telefono: citaEditando.telefono,
      mascota: citaEditando.mascota,
      tipoMascota: citaEditando.tipoMascota,
      otraEspecie: citaEditando.otraEspecie,
      edadMascota: citaEditando.edadMascota,
      veterinarioId: citaEditando.veterinarioId,
      servicio: citaEditando.servicio,
      fecha: nuevaFecha,
      hora: nuevaHora,
      motivo: citaEditando.motivo,
      duracionMinutos: citaEditando.duracionMinutos,
    }

    setProcesando(true)
    try {
      const actualizada = await actualizarCitaApi(Number(citaEditando.id), cambios)
      // Reflejar el cambio sin depender de una segunda petición a la API.
      setCitas((anterior) => ordenarCitas(
        anterior.map((cita) => cita.id === actualizada.id ? actualizada : cita)
      ))
    } catch (error: unknown) {
      setErrorEdicion(mensajeDeError(error))
      return
    } finally {
      setProcesando(false)
    }

    /* -----------------------------------------
       Actualizar pantalla y mostrar mensaje.
    ----------------------------------------- */
    cerrarEdicion()

    setMensajeEsError(false)

    setMensaje(
      'La fecha y la hora de tu cita se actualizaron correctamente.'
    )
  }

  /* =====================================================
     17. CONFIRMAR CANCELACIÓN
  ===================================================== */
  async function confirmarCancelacion(cita: CitaApi) {

    if (
      !usuario ||
      cita.estado !== 'Pendiente' ||
      (
        cita.correoUsuario ||
        cita.correo ||
        ''
      ).toLowerCase() !== usuario.correo.toLowerCase()
    ) {

      setMensajeEsError(true)

      setMensaje(
        'No se puede cancelar esta solicitud.'
      )

      return
    }

    setProcesando(true)
    try {
      const cancelada = await cancelarCitaApi(Number(cita.id))
      setCitas((anterior) => ordenarCitas(
        anterior.map((actual) => actual.id === cancelada.id ? cancelada : actual)
      ))
    } catch (error: unknown) {
      setMensajeEsError(true)
      setMensaje(mensajeDeError(error))
      return
    } finally {
      setProcesando(false)
    }

    /* -----------------------------------------
       Mostrar cambios.
    ----------------------------------------- */
    setCancelandoId(null)

    cerrarEdicion()

    setMensajeEsError(false)

    setMensaje(
      'La cita fue cancelada. Su horario volvió a estar disponible.'
    )
  }
  /* =====================================================
     18. INTERFAZ VISUAL
  ===================================================== */
  return (

    <div className="mis-citas-v2">

      {/* =========================================
          HERO MIS CITAS
      ========================================= */}
      <section className="hero-mis-citas">

        <div
          className="decoracion-mis-citas decoracion-uno"
          aria-hidden="true"
        />

        <div
          className="decoracion-mis-citas decoracion-dos"
          aria-hidden="true"
        />


        <div className="contenedor hero-mis-citas-contenido">

          {/* TEXTO PRINCIPAL */}
          <div className="hero-mis-citas-texto">

            <span className="etiqueta-mis-citas">
              Tus solicitudes
            </span>

            <h1>
              Revisa tus
              <span>citas veterinarias</span>
            </h1>

            <p>
              Consulta tus solicitudes, revisa su estado
              y mantén organizada la atención de tu mascota.
            </p>

            <Link
              to="/solicitar-cita"
              className="boton-nueva-cita"
            >
              Solicitar nueva cita
              <span aria-hidden="true">→</span>
            </Link>

          </div>

          {/* IMAGEN ORIGINAL */}
          <div className="hero-mis-citas-imagen">

            <img
              src="/img/mis-citas-mascotas.png"
              alt="Perro y gato junto a un calendario de citas veterinarias"
              className="imagen-mis-citas"
            />

          </div>

        </div>

      </section>
      {/* =========================================
          CONTENIDO PRINCIPAL
      ========================================= */}
      <main className="seccion-mis-citas">

        <div className="contenedor">
          {/* =====================================
              ENCABEZADO Y CONTADOR DE CITAS
          ===================================== */}
          <div className="encabezado-citas">

            <div>

              <span>
                Mis solicitudes
              </span>

              <h2>
                Citas registradas
              </h2>

              <p>
                Aquí encontrarás las citas que has
                solicitado para tus mascotas.
              </p>

            </div>

            {/* Contador de citas del usuario */}
            <div
              className="contador-citas"
              aria-label={`${citas.length} citas registradas`}
            >

              <strong>
                {citas.length}
              </strong>

              <span>
                {citas.length === 1
                  ? 'cita'
                  : 'citas'}
              </span>

            </div>

          </div>
          {/* =====================================
              FILTRO POR ESTADO
          ===================================== */}
          {citas.length > 0 && (

            <div className="filtros-mis-citas">

              <label htmlFor="filtroEstadoCitas">
                Mostrar citas
              </label>

              <select
                id="filtroEstadoCitas"
                value={filtroEstado}
                onChange={(evento) =>
                  setFiltroEstado(evento.target.value)
                }
              >

                <option value="Todas">
                  Todas
                </option>

                <option value="Pendiente">
                  Pendientes
                </option>

                <option value="Confirmada">
                  Confirmadas
                </option>

                <option value="Completada">
                  Completadas
                </option>

                <option value="Cancelada">
                  Canceladas
                </option>

              </select>

            </div>

          )}

          {/* =====================================
              MENSAJES DE OPERACIONES
          ===================================== */}
          {mensaje && (

            <p
              className={`mensaje-gestion-cita ${
                mensajeEsError
                  ? 'mensaje-gestion-error'
                  : ''
              }`}
              role="status"
            >
              {mensaje}
            </p>

          )}
          {/* =====================================
              CUANDO NO EXISTEN CITAS
          ===================================== */}
          {cargandoCitas ? (
            <p role="status" className="mensaje-gestion-cita">
              Consultando tus citas en MySQL...
            </p>
          ) : errorCitas ? (
            <p role="alert" className="mensaje-gestion-cita mensaje-gestion-error">
              {errorCitas}
            </p>
          ) : citas.length === 0 ? (

            <section
              className="sin-citas"
              aria-live="polite"
            >

              <div
                className="icono-sin-citas"
                aria-hidden="true"
              >
                ♡
              </div>

              <span>
                Tu agenda está vacía
              </span>

              <h2>
                Aún no tienes citas registradas
              </h2>

              <p>
                Cuando solicites una atención para tu mascota,
                aparecerá aquí junto con su fecha,
                horario y estado.
              </p>

              <Link
                to="/solicitar-cita"
                className="boton-sin-citas"
              >
                Solicitar mi primera cita
                <span aria-hidden="true">→</span>
              </Link>

            </section>

          ) : citasVisibles.length === 0 ? (
            /* =====================================
               CUANDO EL FILTRO NO TIENE RESULTADOS
            ===================================== */
            <section className="sin-citas">

              <div
                className="icono-sin-citas"
                aria-hidden="true"
              >
                ♡
              </div>

              <h2>
                No hay citas en este estado
              </h2>

              <p>
                Prueba seleccionando otro estado
                en el filtro.
              </p>

              <button
                type="button"
                className="boton-sin-citas"
                onClick={() =>
                  setFiltroEstado('Todas')
                }
              >
                Mostrar todas las citas
              </button>

            </section>
          ) : (
            /* =====================================
               LISTADO DE CITAS
            ===================================== */
            <section
              className="contenedor-citas"
              aria-label="Mis solicitudes de citas"
            >

              {citasVisibles.map((cita) => {
                /* =================================
                   DATOS DE CADA TARJETA
                ================================= */
                const imagen = imagenMascota(
                  cita.tipoMascota
                )

                const estado =
                  cita.estado || 'Pendiente'

                const puedeGestionar =
                  estado === 'Pendiente'

                const abierta =
                  editandoId === String(cita.id)

                const confirmando =
                  cancelandoId === String(cita.id)
                /* =================================
                   IMAGEN DE FONDO
                   Cada tarjeta muestra una
                   ilustración según su especie.
                ================================= */
                const fondo = {
                  '--imagen-mascota':
                    `url("${imagen}")`
                } as CSSProperties


                return (

                  <article
                    key={String(cita.id)}
                    className="tarjeta-cita"
                    style={fondo}
                  >
                    {/* =========================
                        NOMBRE Y ESTADO
                    ========================= */}
                    <div className="cita-superior">

                      <div className="cita-mascota">

                        <div className="icono-mascota-cita">

                          <img
                            src={imagen}
                            alt={`Ilustración de ${
                              mostrarEspecie(cita)
                            }`}
                            className="imagen-icono-mascota"
                          />

                        </div>


                        <div className="informacion-mascota-cita">

                          <h3>
                            {cita.mascota || 'Mascota'}
                          </h3>

                          <span>
                            {mostrarEspecie(cita)}
                          </span>

                        </div>

                      </div>


                      {/* Estado de la cita */}
                      <span
                        className={`estado-cita ${
                          claseEstado(estado)
                        }`}
                      >
                        {estado}
                      </span>

                    </div>
                    {/* =========================
                        DATOS DE LA CITA
                    ========================= */}
                    <div className="datos-cita">


                      <div className="dato-cita">
                        <span>Servicio</span>

                        <strong>
                          {cita.servicio || 'Sin servicio'}
                        </strong>
                      </div>


                      <div className="dato-cita">
                        <span>Fecha</span>

                        <strong>
                          {mostrarFecha(cita.fecha)}
                        </strong>
                      </div>


                      <div className="dato-cita">
                        <span>Hora</span>

                        <strong>
                          {cita.hora || 'Por confirmar'}
                        </strong>
                      </div>


                      <div className="dato-cita">
                        <span>Propietario</span>

                        <strong>
                          {cita.dueno ||
                            cita.propietario ||
                            'No indicado'}
                        </strong>
                      </div>


                      {/* veterinario elegido */}
                      <div className="dato-cita">

                        <span>Veterinario</span>

                        <strong>
                          {cita.veterinarioNombre ||
                            'Por confirmar'}
                        </strong>

                      </div>

                      {/* edad en meses o años */}
                      <div className="dato-cita">

                        <span>Edad de la mascota</span>

                        <strong>
                          {mostrarEdad(
                            Number(cita.edadMascota)
                          )}
                        </strong>

                      </div>

                    </div>

                    {/* =========================
                        MOTIVO DE CONSULTA
                    ========================= */}
                    <div className="motivo-cita">

                      <span>
                        Motivo o información adicional
                      </span>

                      <p>
                        {cita.motivo?.trim() ||
                          'Sin información adicional.'}
                      </p>

                    </div>
                    {/* =========================
                        PROFESIONAL POR CONFIRMAR
                    ========================= */}
                    {cita.profesionalPorConfirmar &&
                      estado !== 'Cancelada' && (

                        <p className="aviso-confirmacion-profesional">
                          El profesional solicitado está sujeto
                          a confirmación de la clínica.
                        </p>

                      )}


                    {/* =========================
                        BOTONES Y MODIFICACIÓN
                    ========================= */}

                    {puedeGestionar && (

                      <>

                        {/* =====================
                            FORMULARIO MODIFICAR
                        ===================== */}

                        {abierta && (

                          <form
                            className="formulario-editar-cita"
                            onSubmit={guardarCambios}
                          >
                            {/* Nueva fecha */}
                            <div className="campo-editar-cita">

                              <label
                                htmlFor={`fecha-editar-${cita.id}`}
                              >
                                Nueva fecha
                              </label>

                              <select
  id={`fecha-editar-${cita.id}`}
  value={nuevaFecha}
  onChange={(evento) => {
    setNuevaFecha(evento.target.value)
    setNuevaHora('')
    setErrorEdicion('')
  }}
  required
>
  <option value="">Selecciona una fecha</option>

  {fechasDisponibles.map((fecha) => (
    <option key={fecha} value={fecha}>
      {new Date(`${fecha}T12:00:00`).toLocaleDateString('es-CL', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      })}
    </option>
  ))}
</select>

                            </div>

                            {/* Nueva hora */}
                            <div className="campo-editar-cita">

                              <label
                                htmlFor={`hora-editar-${cita.id}`}
                              >
                                Nueva hora
                              </label>

                              <select
                                id={`hora-editar-${cita.id}`}
                                value={nuevaHora}
                                onChange={(evento) => {

                                  setNuevaHora(
                                    evento.target.value
                                  )

                                  setErrorEdicion('')
                                }}
                                disabled={!nuevaFecha || !datosDisponibilidad || horasDisponibles.length === 0}
                                required
                              >

                                <option value="">
                                  Selecciona una hora
                                </option>

                                {horasDisponibles.map((hora) => (
                                  <option key={hora} value={hora}>
                                    {hora}
                                  </option>
                                ))}

                              </select>

                            </div>


                                                        {errorDisponibilidad && (
                              <p className="mensaje-error-edicion" role="alert">
                                {errorDisponibilidad}
                              </p>
                            )}

                            {veterinarioEdicion && (
                              <div className="campo-editar-cita">
                                <small>
                                  Horario de {veterinarioEdicion.nombre}: {' '}
                                  {veterinarioEdicion.dias.join(', ')} · {' '}
                                  {veterinarioEdicion.horario}
                                </small>

                                {!atiendeFecha(nuevaFecha) && (
                                  <p className="mensaje-error-edicion">
                                    El veterinario no atiende el dia seleccionado.
                                  </p>
                                )}

                                {atiendeFecha(nuevaFecha) && horasDisponibles.length === 0 && (
                                  <p className="mensaje-error-edicion">
                                    No hay horarios disponibles para esta fecha.
                                  </p>
                                )}
                              </div>
                            )}
{/* Error de modificación */}
                            {errorEdicion && (

                              <p
                                className="mensaje-error-edicion"
                                role="alert"
                              >
                                {errorEdicion}
                              </p>

                            )}


                            {/* Botones Guardar y Volver */}
                            <div className="acciones-edicion-cita">

                              <button
                                type="submit"
                                className="boton-guardar-cambios"
                                disabled={procesando || !horasDisponibles.some((hora) => hora === nuevaHora)}
                              >
                                Guardar cambios
                              </button>

                              <button
                                type="button"
                                className="boton-cerrar-edicion"
                                onClick={cerrarEdicion}
                              >
                                Volver
                              </button>

                            </div>

                          </form>

                        )}


                        {/* =====================
                            CONFIRMAR CANCELACIÓN
                        ===================== */}

                        {confirmando && (

                          <div
                            className="confirmacion-cancelar-cita"
                            role="group"
                            aria-label="Confirmar cancelación"
                          >

                            <strong>
                              ¿Quieres cancelar esta cita?
                            </strong>

                            <p>
                              La solicitud quedará en estado Cancelada.
                            </p>

                            <div className="acciones-edicion-cita">

                              <button
                                type="button"
                                className="boton-cancelar-cita"
                                disabled={procesando}
                                onClick={() =>
                                  void confirmarCancelacion(cita)
                                }
                              >
                                Sí, cancelar cita
                              </button>

                              <button
                                type="button"
                                className="boton-cerrar-edicion"
                                onClick={() =>
                                  setCancelandoId(null)
                                }
                              >
                                Volver
                              </button>

                            </div>

                          </div>

                        )}

                        {/* =====================
                            BOTONES PRINCIPALES
                        ===================== */}
                        {!abierta && !confirmando && (

                          <div className="acciones-cita">

                            <button
                              type="button"
                              className="boton-modificar-cita"
                              onClick={() =>
                                abrirEdicion(cita)
                              }
                            >
                              Modificar fecha y hora
                            </button>

                            <button
                              type="button"
                              className="boton-cancelar-cita"
                              onClick={() => {

                                setCancelandoId(
                                  String(cita.id)
                                )

                                cerrarEdicion()

                                setMensaje('')
                              }}
                            >
                              Cancelar cita
                            </button>

                          </div>

                        )}

                      </>

                    )}

                  </article>

                )
              })}

            </section>

          )}

        </div>

      </main>
      {/* =========================================
          SECCIÓN DE AYUDA ORIGINAL
      ========================================= */}
      <section className="ayuda-mis-citas">

        <div className="contenedor">

          <div className="tarjeta-ayuda-mis-citas">

            {/* TEXTO */}
            <div className="texto-ayuda-mis-citas">

              <span className="etiqueta-ayuda">
                ¿Tienes alguna duda?
              </span>

              <h2>
                Estamos para ayudarte
              </h2>

              <p>
                Si necesitas modificar información o
                tienes dudas sobre una solicitud,
                puedes contactarnos.
                Estamos para orientarte.
              </p>

              <div className="beneficios-ayuda-citas">

                <span>
                  ♡ Atención cercana
                </span>

                <span>
                  ✦ Resolvemos tus dudas
                </span>

              </div>

            </div>

            {/* IMAGEN ORIGINAL */}
            <div className="imagen-ayuda-citas">

              <div
                className="circulo-ayuda circulo-ayuda-rosa"
                aria-hidden="true"
              />

              <div
                className="circulo-ayuda circulo-ayuda-celeste"
                aria-hidden="true"
              />

              <img
                src="/img/mascotas-cita.png"
                alt="Perro y gato de Patitas Felices"
              />

            </div>

            {/* BOTÓN DE CONTACTO */}
            <div className="accion-ayuda-citas">

              <Link
                to="/contacto"
                className="boton-ayuda"
              >
                Ir a contacto

                <span aria-hidden="true">
                  →
                </span>

              </Link>

              <small>
                Estamos para orientarte
              </small>

            </div>

          </div>

        </div>

      </section>

    </div>

  )
}