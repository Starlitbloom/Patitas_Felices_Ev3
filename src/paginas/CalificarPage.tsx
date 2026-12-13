/* PÁGINA (contenedor) — Encuesta de satisfacción (/calificar).
   La abre el QR del carnet de la mascota (/calificar?mascota=ID), también desde el celular.
   - Cinco preguntas con 1 a 5 estrellas (obligatorias).
   - Veterinario y servicio (listas del backend), comentario y nombre (opcionales).
   - POST /encuestas en contacto-service (público). Los promedios se ven en Admin → Reportes. */
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ApiError, mensajeDeError } from '../services/api'
import {
  PREGUNTAS_ENCUESTA,
  TEXTO_ESTRELLAS,
  preguntasSinResponder,
  responderEncuesta,
  type ClavePregunta,
} from '../services/encuestasService'
import { consultarVeterinariosApi } from '../services/veterinariosService'
import { listarServiciosClinicos } from '../services/serviciosClinicosService'
import { Boton } from '../componentes/atomos/Boton'
import '../styles/estilo-calificar.css'

type Notas = Partial<Record<ClavePregunta, number>>

/** Fila de 5 estrellas que se pueden elegir con el mouse, el dedo o el teclado. */
function Estrellas({ id, valor, onCambio }: { id: string; valor: number; onCambio: (n: number) => void }) {
  const [sobre, setSobre] = useState(0)
  const mostrado = sobre || valor
  return (
    <div className="calificar-estrellas" role="radiogroup" aria-labelledby={`${id}-pregunta`} onMouseLeave={() => setSobre(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={valor === n}
          aria-label={`${n} ${n === 1 ? 'estrella' : 'estrellas'}: ${TEXTO_ESTRELLAS[n]}`}
          className={`calificar-estrella ${n <= mostrado ? 'calificar-estrella--llena' : ''}`}
          onClick={() => onCambio(n)}
          onMouseEnter={() => setSobre(n)}
        >
          ★
        </button>
      ))}
      <span className="calificar-estrellas-texto" aria-hidden="true">
        {mostrado ? TEXTO_ESTRELLAS[mostrado] : ''}
      </span>
    </div>
  )
}

export default function CalificarPage() {
  const [parametros] = useSearchParams()
  const mascotaId = Number(parametros.get('mascota')) || undefined

  const [notas, setNotas] = useState<Notas>({})
  const [veterinario, setVeterinario] = useState('')
  const [servicio, setServicio] = useState('')
  const [comentario, setComentario] = useState('')
  const [nombre, setNombre] = useState('')

  const [veterinarios, setVeterinarios] = useState<string[]>([])
  const [servicios, setServicios] = useState<string[]>([])
  const [faltan, setFaltan] = useState<ClavePregunta[]>([])
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [enviada, setEnviada] = useState(false)

  // Listas para elegir veterinario y servicio (si no cargan, se escribe a mano)
  useEffect(() => {
    let activo = true
    consultarVeterinariosApi()
      .then((lista) => activo && setVeterinarios(lista.filter((v) => v.especies.length > 0).map((v) => v.nombre)))
      .catch(() => activo && setVeterinarios([]))
    listarServiciosClinicos()
      .then((lista) => activo && setServicios([...new Set(lista.map((s) => s.nombre))]))
      .catch(() => activo && setServicios([]))
    return () => {
      activo = false
    }
  }, [])

  const elegir = (clave: ClavePregunta) => (n: number) => {
    setNotas((prev) => ({ ...prev, [clave]: n }))
    setFaltan((prev) => prev.filter((c) => c !== clave))
    setError(null)
  }

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    const sinResponder = preguntasSinResponder(notas)
    setFaltan(sinResponder)
    if (sinResponder.length > 0) {
      setError('Elige de 1 a 5 estrellas en todas las preguntas.')
      return
    }
    setEnviando(true)
    try {
      await responderEncuesta({ ...(notas as Record<ClavePregunta, number>), mascotaId, veterinario, servicio, comentario, nombre })
      setEnviada(true)
    } catch (err) {
      if (err instanceof ApiError && err.campo && PREGUNTAS_ENCUESTA.some((p) => p.clave === err.campo)) {
        setFaltan([err.campo as ClavePregunta])
      }
      setError(mensajeDeError(err))
    } finally {
      setEnviando(false)
    }
  }

  if (enviada) {
    return (
      <main className="calificar-pagina">
        <section className="calificar-tarjeta calificar-gracias" role="status">
          <span className="calificar-gracias-icono" aria-hidden="true">🐾</span>
          <h1>¡Gracias por tu opinión!</h1>
          <p>Tu calificación nos ayuda a cuidar mejor a cada mascota que llega a Veterinaria San Marcos.</p>
          <Link to="/" className="boton-principal">
            Volver al inicio
          </Link>
        </section>
      </main>
    )
  }

  return (
    <main className="calificar-pagina">
      <form className="calificar-tarjeta" onSubmit={(e) => void enviar(e)} noValidate aria-label="Encuesta de satisfacción">
        <header className="calificar-cabecera">
          <img src="/img/logo-patitas.png" alt="Patitas Felices" className="calificar-logo" />
          <h1>¿Cómo te atendimos?</h1>
          <p>
            Califica tu visita a Veterinaria San Marcos de 1 a 5 estrellas. Solo toma un minuto.
            {mascotaId && <span className="calificar-ficha"> Ficha PF-{String(mascotaId).padStart(6, '0')}</span>}
          </p>
        </header>

        <div className="calificar-fila">
          <label htmlFor="calificar-veterinario">
            Veterinario/a que te atendió <small>(opcional)</small>
          </label>
          {veterinarios.length > 0 ? (
            <select id="calificar-veterinario" value={veterinario} onChange={(e) => setVeterinario(e.target.value)}>
              <option value="">No lo recuerdo</option>
              {veterinarios.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          ) : (
            <input id="calificar-veterinario" value={veterinario} maxLength={80} onChange={(e) => setVeterinario(e.target.value)} />
          )}
        </div>

        <div className="calificar-fila">
          <label htmlFor="calificar-servicio">
            Servicio que recibió tu mascota <small>(opcional)</small>
          </label>
          {servicios.length > 0 ? (
            <select id="calificar-servicio" value={servicio} onChange={(e) => setServicio(e.target.value)}>
              <option value="">Elige un servicio</option>
              {servicios.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          ) : (
            <input id="calificar-servicio" value={servicio} maxLength={80} onChange={(e) => setServicio(e.target.value)} />
          )}
        </div>

        <ol className="calificar-preguntas">
          {PREGUNTAS_ENCUESTA.map((p) => (
            <li key={p.clave} className={faltan.includes(p.clave) ? 'calificar-pregunta--falta' : ''}>
              <span id={`${p.clave}-pregunta`}>{p.texto}</span>
              <Estrellas id={p.clave} valor={notas[p.clave] ?? 0} onCambio={elegir(p.clave)} />
            </li>
          ))}
        </ol>

        <div className="calificar-fila">
          <label htmlFor="calificar-comentario">
            ¿Algo más que quieras contarnos? <small>(opcional)</small>
          </label>
          <textarea
            id="calificar-comentario"
            value={comentario}
            maxLength={500}
            rows={3}
            placeholder="Ej: La doctora fue muy cariñosa con Luna."
            onChange={(e) => setComentario(e.target.value)}
          />
          <small className="calificar-contador">{comentario.length}/500</small>
        </div>

        <div className="calificar-fila">
          <label htmlFor="calificar-nombre">
            Tu nombre <small>(opcional)</small>
          </label>
          <input id="calificar-nombre" value={nombre} maxLength={60} onChange={(e) => setNombre(e.target.value)} />
        </div>

        {error && (
          <p className="calificar-error" role="alert">
            {error}
          </p>
        )}

        <Boton type="submit" variante="degradado" disabled={enviando}>
          {enviando ? 'Enviando…' : 'Enviar calificación'}
        </Boton>
      </form>
    </main>
  )
}
