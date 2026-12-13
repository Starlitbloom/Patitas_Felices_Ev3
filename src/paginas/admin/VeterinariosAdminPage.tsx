import { useEffect, useState } from 'react'

import { EncabezadoAdmin } from '../../componentes/organismos/EncabezadoAdmin'
import { Modal } from '../../componentes/organismos/Modal'
import { Boton } from '../../componentes/atomos/Boton'
import { FormularioVeterinario } from '../../componentes/organismos/FormularioVeterinario'

import {
  consultarVeterinariosApi,
  guardarVeterinarioApi,
  eliminarVeterinarioApi,
  type DatosVeterinario
} from '../../services/veterinariosService'

import { mensajeDeError, pedir } from '../../services/api'
import type { Veterinario } from '../../types/veterinario'
import type { CitaApi } from '../../services/citasApiService'

import '../../styles/estilo-admin-veterinarios.css'

const FOTO_DEFAULT = '/img/default-veterinario.png'

const ORIGINALES = new Set([
  'f.rios@patitasfelices.cl',
  'm.contreras@patitasfelices.cl',
  'i.pavez@patitasfelices.cl',
  'c.bravo@patitasfelices.cl',
  'recepcion@patitasfelices.cl'
])

function esOriginal(v: Veterinario) {
  return ORIGINALES.has(
    v.correo.trim().toLowerCase()
  )
}

async function tieneCitasActivas(id: number) {
  const citas = await pedir<CitaApi[]>(
    'cita',
    '/citas'
  )

  return citas.some(cita =>
    String(cita.veterinarioId) === String(id) &&
    ['pendiente', 'confirmada'].includes(
      cita.estado.trim().toLowerCase()
    )
  )
}

export default function VeterinariosAdminPage() {

  const [lista, setLista] = useState<Veterinario[]>([])
  const [cargando, setCargando] = useState(true)
  const [ocupado, setOcupado] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const [cargoFiltro, setCargoFiltro] = useState('Todos')

  const [formularioAbierto, setFormularioAbierto] =
    useState(false)

  const [editando, setEditando] =
    useState<Veterinario | undefined>(undefined)

  const [porEliminar, setPorEliminar] =
    useState<Veterinario | null>(null)

  const [aviso, setAviso] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true

    consultarVeterinariosApi()
      .then(datos => {
        if (activo) setLista(datos)
      })
      .catch(e => {
        if (activo) setError(mensajeDeError(e))
      })
      .finally(() => {
        if (activo) setCargando(false)
      })

    return () => {
      activo = false
    }
  }, [])

  async function recargar() {
    setCargando(true)
    setError('')

    try {
      setLista(await consultarVeterinariosApi())
    } catch (e) {
      setError(mensajeDeError(e))
    } finally {
      setCargando(false)
    }
  }

  function abrirFormulario(v?: Veterinario) {
    setError('')
    setAviso('')
    setEditando(v)
    setFormularioAbierto(true)
  }

  function cerrarFormulario() {
    if (ocupado) return

    setFormularioAbierto(false)
    setEditando(undefined)
  }

  async function guardar(datos: DatosVeterinario) {

    setOcupado(true)

    try {
      if (editando) {
        const cambiaDisponibilidad =
          editando.horario !== datos.horario ||
          editando.cargo !== datos.cargo ||
          JSON.stringify([...editando.dias].sort()) !==
          JSON.stringify([...datos.dias].sort()) ||
          JSON.stringify([...editando.especies].sort()) !==
          JSON.stringify([...datos.especies].sort())

        if (
          cambiaDisponibilidad &&
          await tieneCitasActivas(editando.id)
        ) {
          throw new Error(
            'Este profesional tiene citas activas. Reprograma o resuelve sus citas antes de cambiar su disponibilidad.'
          )
        }
      }

      const resultado = await guardarVeterinarioApi(
        datos,
        editando?.id
      )

      setLista(anterior => [
        ...anterior.filter(v => v.id !== resultado.id),
        resultado
      ].sort((a, b) => a.id - b.id))

      setAviso(
        editando
          ? 'Veterinario actualizado correctamente.'
          : 'Veterinario registrado correctamente.'
      )

      setFormularioAbierto(false)
      setEditando(undefined)

    } finally {
      setOcupado(false)
    }
  }

  async function confirmarEliminar() {

    if (!porEliminar || ocupado) return

    if (esOriginal(porEliminar)) {
      setError('No puedes eliminar un integrante original.')
      setPorEliminar(null)
      return
    }

    setOcupado(true)
    setAviso('')
    setError('')

    try {
      if (await tieneCitasActivas(porEliminar.id)) {
        setError(
          'No puedes eliminar un veterinario con citas pendientes o confirmadas.'
        )
        return
      }

      await eliminarVeterinarioApi(porEliminar.id)

      setLista(anterior =>
        anterior.filter(v => v.id !== porEliminar.id)
      )

      setAviso('Veterinario eliminado correctamente.')

    } catch (e) {
      setError(mensajeDeError(e))
    } finally {
      setOcupado(false)
      setPorEliminar(null)
    }
  }

  const filtrados = lista.filter(v => {

    const coincideTexto =
      `${v.nombre} ${v.cargo} ${v.correo} ${v.area}`
        .toLowerCase()
        .includes(busqueda.trim().toLowerCase())

    const coincideCargo =
      cargoFiltro === 'Todos' ||
      v.cargo === cargoFiltro

    return coincideTexto && coincideCargo
  })

  return (<div className="admin-vet-page">
      <EncabezadoAdmin>
        Veterinarios
      </EncabezadoAdmin>

      <section className="admin-kpis">

        <div className="admin-vet-kpi">
          <span>Integrantes registrados</span>
          <strong>{lista.length}</strong>
        </div>

        <div className="admin-vet-kpi">
          <span>Médicos veterinarios</span>
          <strong>
            {lista.filter(v =>
              v.cargo === 'Médico veterinario'
            ).length}
          </strong>
        </div>

        <div className="admin-vet-kpi">
          <span>Personal de apoyo</span>
          <strong>
            {lista.filter(v =>
              v.cargo !== 'Médico veterinario'
            ).length}
          </strong>
        </div>

      </section>

      {aviso && (
        <div className="admin-aviso" role="status">
          {aviso}
        </div>
      )}

      {error && (
        <div className="admin-aviso admin-aviso--error" role="alert">
          {error}
        </div>
      )}

      <div className="admin-vet-toolbar">

        <input
          className="admin-buscador"
          placeholder="Buscar por nombre, correo o especialidad..."
          aria-label="Buscar veterinario"
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
        />

        <select
          className="admin-select"
          aria-label="Filtrar por cargo"
          value={cargoFiltro}
          onChange={e => setCargoFiltro(e.target.value)}
        >
          <option>Todos</option>
          <option>Médico veterinario</option>
          <option>Técnico veterinario</option>
          <option>Recepcionista</option>
        </select>

        <Boton
          variante="limpiar"
          disabled={cargando || ocupado}
          onClick={() => void recargar()}
        >
          Actualizar
        </Boton>

        <Boton
          variante="exportar"
          disabled={cargando || ocupado}
          onClick={() => abrirFormulario()}
        >
          + Nuevo veterinario
        </Boton>

      </div>

      <section className="admin-tabla-seccion">

        {cargando ? (
          <p className="admin-tabla-vacia">
            Cargando veterinarios...
          </p>
        ) : filtrados.length === 0 ? (
          <p className="admin-tabla-vacia">
            No se encontraron veterinarios.
          </p>
        ) : (

          <div className="admin-tabla-wrap table-responsive">

            <table className="admin-tabla">

              <thead>
                <tr>
                  <th>Profesional</th>
                  <th>Cargo y especialidad</th>
                  <th>Días de atención</th>
                  <th>Horario</th>
                  <th>Acciones</th>
                </tr>
              </thead>

              <tbody>

                {filtrados.map(v => (

                  <tr key={v.id}>

                    <td>
                      <div className="admin-vet-persona">

                        <img
                          src={v.imagen?.trim() || FOTO_DEFAULT}
                          alt={v.nombre}
                          onError={e => {
                            if (!e.currentTarget.src.endsWith(FOTO_DEFAULT)) {
                              e.currentTarget.src = FOTO_DEFAULT
                            }
                          }}
                        />

                        <div>
                          <strong>{v.nombre}</strong>
                          <small>{v.correo}</small>

                          {esOriginal(v) && (
                            <small className="admin-vet-protegido">
                              Integrante original
                            </small>
                          )}
                        </div>

                      </div>
                    </td>

                    <td>
                      {v.cargo}
                      <small className="admin-vet-secundario">
                        {v.area}
                      </small>
                    </td>

                    <td>{v.dias.join(', ')}</td>
                    <td>{v.horario}</td>

                    <td>
                      <div className="admin-vet-acciones">

                        <Boton
                          variante="editar"
                          disabled={ocupado}
                          onClick={() => abrirFormulario(v)}
                        >
                          Editar
                        </Boton>

                        <Boton
                          variante="eliminar"
                          disabled={ocupado || esOriginal(v)}
                          title={
                            esOriginal(v)
                              ? 'Integrante original protegido'
                              : 'Eliminar veterinario'
                          }
                          onClick={() => setPorEliminar(v)}
                        >
                          Eliminar
                        </Boton>

                      </div>
                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>
        )}

      </section>

      <Modal
        abierto={formularioAbierto}
        titulo={
          editando
            ? 'Editar veterinario'
            : 'Nuevo veterinario'
        }
        onCerrar={cerrarFormulario}
        ancho
      >
        {formularioAbierto && (
          <FormularioVeterinario
            key={editando?.id ?? 'nuevo'}
            veterinario={editando}
            protegido={editando ? esOriginal(editando) : false}
            onGuardar={guardar}
            onCancelar={cerrarFormulario}
          />
        )}
      </Modal>

      <Modal
        abierto={porEliminar !== null}
        titulo="Eliminar veterinario"
        onCerrar={() => {
          if (!ocupado) setPorEliminar(null)
        }}
      >

        <p>
          ¿Estás seguro de eliminar a
          {' '}{porEliminar?.nombre}?
        </p>

        <p>
          Esta acción eliminará al profesional del equipo.
          No se eliminarán sus citas históricas.
        </p>

        <div className="admin-panel-editar-botones">

          <Boton
            variante="limpiar"
            disabled={ocupado}
            onClick={() => setPorEliminar(null)}
          >
            Cancelar
          </Boton>

          <Boton
            variante="eliminar"
            disabled={ocupado}
            onClick={() => void confirmarEliminar()}
          >
            {ocupado ? 'Comprobando...' : 'Eliminar'}
          </Boton>

        </div>

      </Modal>

    </div>
  )
}