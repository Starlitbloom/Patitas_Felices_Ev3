/* PÁGINA (contenedor) — Recordatorios (admin y recepcionista).
   - "Programar recordatorio": título, mensaje, fecha/hora y a quién va.
     notificacion-service revisa cada minuto y, al llegar la hora, lo publica
     solo en la campanita 🔔 de cada destinatario (y por correo si se marca).
   - Tabla con los recordatorios pendientes y enviados (los pendientes se pueden eliminar).
   - "Recordatorios de citas": se envían solos todos los días a las 09:00 a quienes
     tienen cita mañana; el botón permite enviarlos en el momento. */
import { useEffect, useState, type FormEvent } from 'react'
import { ApiError, mensajeDeError } from '../../services/api'
import {
  TEXTO_DESTINO,
  crearRecordatorio,
  eliminarRecordatorio,
  enviarRecordatoriosDeCitas,
  listarRecordatorios,
  validarRecordatorio,
  type DatosRecordatorio,
  type DestinoRecordatorio,
  type Recordatorio,
} from '../../services/recordatoriosService'
import { EncabezadoAdmin } from '../../componentes/organismos/EncabezadoAdmin'
import { Modal } from '../../componentes/organismos/Modal'
import { ModalConfirmacion } from '../../componentes/organismos/ModalConfirmacion'
import { Boton } from '../../componentes/atomos/Boton'

type Errores = Partial<Record<keyof DatosRecordatorio, string>>

/** "2026-12-20T09:30" para el input datetime-local, 10 minutos desde ahora. */
function enDiezMinutos(): string {
  const fecha = new Date(Date.now() + 10 * 60_000)
  fecha.setSeconds(0, 0)
  const local = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

function vacio(): DatosRecordatorio {
  return { titulo: '', mensaje: '', fechaHora: enDiezMinutos(), destino: 'CLIENTES', correoDestinatario: '', enlace: '', enviarCorreo: false }
}

/** "2026-12-20T09:30:00" → "20-12-2026 09:30" */
function formatearFechaHora(valor: string | null): string {
  if (!valor) return '—'
  const [fecha, hora = ''] = valor.split('T')
  const [a, m, d] = fecha.split('-')
  return `${d}-${m}-${a} ${hora.slice(0, 5)}`.trim()
}

export default function RecordatoriosPage() {
  const [recordatorios, setRecordatorios] = useState<Recordatorio[]>([])
  const [cargando, setCargando] = useState(true)
  const [aviso, setAviso] = useState<{ texto: string; error?: boolean } | null>(null)

  const [formulario, setFormulario] = useState<DatosRecordatorio | null>(null)
  const [errores, setErrores] = useState<Errores>({})
  const [guardando, setGuardando] = useState(false)
  const [aEliminar, setAEliminar] = useState<Recordatorio | null>(null)
  const [enviandoCitas, setEnviandoCitas] = useState(false)

  const recargar = async () => {
    try {
      setRecordatorios(await listarRecordatorios())
    } catch (e) {
      setAviso({ texto: mensajeDeError(e), error: true })
    }
  }

  // Carga inicial y se actualiza cada 30 s para ver cuándo pasan a "Enviado"
  useEffect(() => {
    let activo = true
    const cargar = () =>
      listarRecordatorios()
        .then((lista) => activo && setRecordatorios(lista))
        .catch((e) => activo && setAviso({ texto: mensajeDeError(e), error: true }))
        .finally(() => activo && setCargando(false))
    void cargar()
    const intervalo = window.setInterval(() => void cargar(), 30_000)
    return () => {
      activo = false
      window.clearInterval(intervalo)
    }
  }, [])

  const cambiar = <K extends keyof DatosRecordatorio>(campo: K, valor: DatosRecordatorio[K]) => {
    setFormulario((f) => (f ? { ...f, [campo]: valor } : f))
    setErrores((e) => ({ ...e, [campo]: undefined }))
  }

  const guardar = async (e: FormEvent) => {
    e.preventDefault()
    if (!formulario) return
    const nuevos = validarRecordatorio(formulario)
    setErrores(nuevos)
    if (Object.keys(nuevos).length > 0) return
    setGuardando(true)
    try {
      const creado = await crearRecordatorio(formulario)
      setFormulario(null)
      setAviso({ texto: `Recordatorio "${creado.titulo}" programado para el ${formatearFechaHora(creado.fechaHora)}.` })
      await recargar()
    } catch (error) {
      if (error instanceof ApiError && error.campo) {
        setErrores({ [error.campo]: error.message })
      } else {
        setErrores({ titulo: mensajeDeError(error) })
      }
    } finally {
      setGuardando(false)
    }
  }

  const confirmarEliminar = async () => {
    if (!aEliminar) return
    const r = aEliminar
    setAEliminar(null)
    try {
      await eliminarRecordatorio(r.id)
      setAviso({ texto: `Se eliminó "${r.titulo}".` })
      await recargar()
    } catch (e) {
      setAviso({ texto: mensajeDeError(e), error: true })
    }
  }

  const enviarCitasAhora = async () => {
    setEnviandoCitas(true)
    try {
      const r = await enviarRecordatoriosDeCitas()
      setAviso({
        texto:
          r.citasDelDia === 0
            ? 'No hay citas pendientes o confirmadas para mañana.'
            : `Citas de mañana: ${r.citasDelDia}. Avisos nuevos: ${r.avisosCreados}` +
              (r.yaAvisadas ? ` (ya avisadas antes: ${r.yaAvisadas})` : '') + '.',
      })
    } catch (e) {
      setAviso({ texto: mensajeDeError(e), error: true })
    } finally {
      setEnviandoCitas(false)
    }
  }

  const pendientes = recordatorios.filter((r) => !r.enviado).length

  return (
    <>
      <EncabezadoAdmin>Recordatorios ⏰</EncabezadoAdmin>

      {aviso && (
        <div className={`admin-aviso ${aviso.error ? 'admin-aviso--error' : ''}`.trim()} role="status">
          {aviso.texto}
          <button type="button" onClick={() => setAviso(null)} aria-label="Cerrar aviso">
            ✕
          </button>
        </div>
      )}

      <section className="admin-recordatorios-intro">
        <div>
          <h2>Recordatorios programados</h2>
          <p>
            Elige el día y la hora: cuando llegue el momento, el aviso aparece solo en la campanita 🔔 de las personas elegidas.
            {pendientes > 0 && ` Hay ${pendientes} por enviar.`}
          </p>
        </div>
        <Boton variante="exportar" onClick={() => { setFormulario(vacio()); setErrores({}) }}>
          + Programar recordatorio
        </Boton>
      </section>

      <section className="admin-tabla-seccion" aria-busy={cargando}>
        {cargando ? (
          <p className="admin-tabla-vacia">Cargando recordatorios…</p>
        ) : recordatorios.length === 0 ? (
          <p className="admin-tabla-vacia">Todavía no hay recordatorios programados.</p>
        ) : (
          <div className="admin-tabla-wrap table-responsive">
            <table className="admin-tabla">
              <thead>
                <tr>
                  <th>Fecha y hora</th>
                  <th>Título</th>
                  <th>Para</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {recordatorios.map((r) => (
                  <tr key={r.id}>
                    <td>{formatearFechaHora(r.fechaHora)}</td>
                    <td>
                      <strong>{r.titulo}</strong>
                      <br />
                      <small>{r.mensaje}</small>
                    </td>
                    <td>
                      {r.destino === 'USUARIO' ? r.correoDestinatario : TEXTO_DESTINO[r.destino]}
                      {r.enviarCorreo && <small className="admin-recordatorio-correo"> · también por correo</small>}
                    </td>
                    <td>
                      <span className={`admin-badge ${r.enviado ? 'admin-badge--respondido' : 'admin-badge--pendiente'}`}>
                        {r.enviado ? `Enviado a ${r.totalDestinatarios ?? 0}` : 'Pendiente'}
                      </span>
                    </td>
                    <td>
                      {r.enviado ? (
                        <small>{formatearFechaHora(r.fechaEnvio)}</small>
                      ) : (
                        <Boton variante="eliminar" onClick={() => setAEliminar(r)} aria-label={`Eliminar ${r.titulo}`}>
                          Eliminar
                        </Boton>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="admin-recordatorios-intro admin-recordatorios-citas">
        <div>
          <h2>Recordatorios de citas 📅</h2>
          <p>Se envían solos todos los días a las 09:00 a quienes tienen una cita mañana (campanita y correo). No se repiten.</p>
        </div>
        <Boton variante="accion" onClick={() => void enviarCitasAhora()} disabled={enviandoCitas}>
          {enviandoCitas ? 'Enviando…' : 'Enviar ahora los de mañana'}
        </Boton>
      </section>

      <Modal abierto={formulario !== null} titulo="Programar recordatorio" onCerrar={() => setFormulario(null)} ancho>
        {formulario && (
          <form className="admin-mensaje-respuesta admin-novedad-form" onSubmit={(e) => void guardar(e)} noValidate>
            <label htmlFor="recordatorio-titulo" className="admin-modal-seccion">Título</label>
            <input
              id="recordatorio-titulo"
              className="admin-buscador"
              value={formulario.titulo}
              maxLength={80}
              placeholder="Ej: Campaña de vacunación"
              onChange={(e) => cambiar('titulo', e.target.value)}
              aria-invalid={errores.titulo ? true : undefined}
            />
            {errores.titulo && <p className="admin-campo-error" role="alert">{errores.titulo}</p>}

            <label htmlFor="recordatorio-mensaje" className="admin-modal-seccion">Mensaje</label>
            <textarea
              id="recordatorio-mensaje"
              value={formulario.mensaje}
              maxLength={300}
              placeholder="Lo que verá la persona en la campanita"
              onChange={(e) => cambiar('mensaje', e.target.value)}
              aria-invalid={errores.mensaje ? true : undefined}
            />
            {errores.mensaje && <p className="admin-campo-error" role="alert">{errores.mensaje}</p>}

            <label htmlFor="recordatorio-fecha" className="admin-modal-seccion">Fecha y hora</label>
            <input
              id="recordatorio-fecha"
              type="datetime-local"
              className="admin-buscador"
              value={formulario.fechaHora}
              onChange={(e) => cambiar('fechaHora', e.target.value)}
              aria-invalid={errores.fechaHora ? true : undefined}
            />
            {errores.fechaHora && <p className="admin-campo-error" role="alert">{errores.fechaHora}</p>}

            <label htmlFor="recordatorio-destino" className="admin-modal-seccion">Para quién</label>
            <select
              id="recordatorio-destino"
              className="admin-select"
              value={formulario.destino}
              onChange={(e) => cambiar('destino', e.target.value as DestinoRecordatorio)}
            >
              {(Object.keys(TEXTO_DESTINO) as DestinoRecordatorio[]).map((d) => (
                <option key={d} value={d}>
                  {TEXTO_DESTINO[d]}
                </option>
              ))}
            </select>

            {formulario.destino === 'USUARIO' && (
              <>
                <label htmlFor="recordatorio-correo" className="admin-modal-seccion">Correo de la persona</label>
                <input
                  id="recordatorio-correo"
                  type="email"
                  className="admin-buscador"
                  value={formulario.correoDestinatario ?? ''}
                  maxLength={100}
                  placeholder="camila.rojas@gmail.com"
                  onChange={(e) => cambiar('correoDestinatario', e.target.value)}
                  aria-invalid={errores.correoDestinatario ? true : undefined}
                />
                {errores.correoDestinatario && <p className="admin-campo-error" role="alert">{errores.correoDestinatario}</p>}
              </>
            )}

            <label htmlFor="recordatorio-enlace" className="admin-modal-seccion">Enlace al hacer clic (opcional)</label>
            <input
              id="recordatorio-enlace"
              className="admin-buscador"
              value={formulario.enlace ?? ''}
              maxLength={150}
              placeholder="/solicitar-cita"
              onChange={(e) => cambiar('enlace', e.target.value)}
              aria-invalid={errores.enlace ? true : undefined}
            />
            {errores.enlace && <p className="admin-campo-error" role="alert">{errores.enlace}</p>}

            <label className="admin-novedad-check">
              <input type="checkbox" checked={formulario.enviarCorreo} onChange={(e) => cambiar('enviarCorreo', e.target.checked)} />{' '}
              Enviar también por correo
            </label>

            <div className="admin-mensaje-acciones">
              <Boton type="submit" disabled={guardando}>
                {guardando ? 'Guardando…' : 'Programar'}
              </Boton>
              <Boton variante="limpiar" onClick={() => setFormulario(null)}>
                Cancelar
              </Boton>
            </div>
          </form>
        )}
      </Modal>

      <ModalConfirmacion
        abierto={aEliminar !== null}
        titulo="Eliminar recordatorio"
        mensaje={`¿Eliminar "${aEliminar?.titulo ?? ''}"? Todavía no se ha enviado.`}
        textoConfirmar="Eliminar"
        onConfirmar={() => void confirmarEliminar()}
        onCancelar={() => setAEliminar(null)}
      />
    </>
  )
}
