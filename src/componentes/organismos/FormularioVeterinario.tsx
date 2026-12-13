import { useState, type FormEvent } from 'react'
import type { Veterinario, Cargo, Especie } from '../../types/veterinario'
import type { DatosVeterinario } from '../../services/veterinariosService'
import { ApiError, mensajeDeError } from '../../services/api'
import { Boton } from '../atomos/Boton'
import { listarUsuarios } from '../../services/usuariosService'
import '../../styles/estilo-admin-veterinarios.css'

const FOTO_DEFAULT = '/img/default-veterinario.png'

const DIAS = [
  'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'
]

const ESPECIES: Especie[] = [
  'Perros', 'Gatos', 'Conejos', 'Aves'
]

const CARGOS: Cargo[] = [
  'Médico veterinario',
  'Técnico veterinario',
  'Recepcionista'
]

const VALORES_VACIOS: DatosVeterinario = {
  nombre: '',
  cargo: 'Médico veterinario',
  titulo: '',
  area: '',
  especies: [],
  experiencia: 0,
  descripcion: '',
  dias: [],
  horario: '09:00 - 18:00',
  imagen: '',
  correo: ''
}

type Campo = keyof DatosVeterinario
type Errores = Partial<Record<Campo, string>>

interface Props {
  veterinario?: Veterinario
  protegido?: boolean
  onGuardar: (datos: DatosVeterinario) => Promise<void>
  onCancelar: () => void
}

function imagenValida(valor: string): boolean {
  if (!valor) return true

  if (valor.startsWith('/') && !valor.startsWith('//')) {
    return !valor.includes('\\')
  }

  try {
    const url = new URL(valor)
    return ['http:', 'https:'].includes(url.protocol)
  } catch {
    return false
  }
}

function validar(datos: DatosVeterinario): Errores {
  const errores: Errores = {}

  const nombre = datos.nombre.trim()

  if (!nombre) {
    errores.nombre = 'El nombre es obligatorio.'
  } else if (
    !/^[\p{L}\p{M} .'-]+$/u.test(nombre) ||
    !/\p{L}/u.test(nombre)
  ) {
    errores.nombre = 'Ingresa un nombre sin números ni símbolos inválidos.'
  } else if (nombre.length > 100) {
    errores.nombre = 'El nombre admite hasta 100 caracteres.'
  }

  const correo = datos.correo.trim()

  if (!correo) {
    errores.correo = 'El correo electrónico es obligatorio.'
  } else if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) ||
    correo.length > 150
  ) {
    errores.correo = 'Ingresa un correo electrónico válido.'
  }

  if (!CARGOS.includes(datos.cargo)) {
    errores.cargo = 'Selecciona un cargo válido.'
  }

  if (!datos.titulo.trim() || datos.titulo.length > 100) {
    errores.titulo = 'Ingresa el título profesional (máximo 100 caracteres).'
  }

  if (!datos.area.trim() || datos.area.length > 150) {
    errores.area = 'Ingresa el área de especialización (máximo 150 caracteres).'
  }

  if (
    !Number.isInteger(datos.experiencia) ||
    datos.experiencia < 0 ||
    datos.experiencia > 2147483647
  ) {
    errores.experiencia = 'Ingresa un número entero mayor o igual a cero.'
  }

  if (!datos.descripcion.trim()) {
    errores.descripcion = 'La descripción profesional es obligatoria.'
  } else if (datos.descripcion.length > 2000) {
    errores.descripcion = 'La descripción admite hasta 2000 caracteres.'
  }

  if (
    datos.cargo === 'Médico veterinario' &&
    datos.especies.length === 0
  ) {
    errores.especies = 'Selecciona al menos una especie.'
  }

  if (datos.especies.some(e => !ESPECIES.includes(e))) {
    errores.especies = 'Selecciona especies válidas.'
  }

  if (!datos.dias.length) {
    errores.dias = 'Selecciona al menos un día de atención.'
  } else if (datos.dias.some(d => !DIAS.includes(d))) {
    errores.dias = 'Selecciona nuevamente los días. Solo se permite de lunes a viernes.'
  }

  const [inicio, fin] = datos.horario.split(' - ')
  const formato = /^([01]\d|2[0-3]):[0-5]\d$/

  if (
    !inicio || !fin ||
    !formato.test(inicio) ||
    !formato.test(fin)
  ) {
    errores.horario = 'Ingresa ambas horas correctamente.'
  } else if (inicio < '09:00' || fin > '19:00') {
    errores.horario = 'El horario debe estar entre las 09:00 y las 19:00.'
  } else if (inicio >= fin) {
    errores.horario = 'La hora de término debe ser posterior a la de inicio.'
  }

  if (
    datos.imagen.length > 500 ||
    !imagenValida(datos.imagen.trim())
  ) {
    errores.imagen = 'Ingresa una ruta local o una URL http/https válida.'
  }

  return errores
}

export function FormularioVeterinario({
  veterinario,
  protegido = false,
  onGuardar,
  onCancelar
}: Props) {

  const [datos, setDatos] = useState<DatosVeterinario>(() => {
    if (!veterinario) return { ...VALORES_VACIOS }

    const { id: _id, ...resto } = veterinario
    return resto
  })

  const [errores, setErrores] = useState<Errores>({})
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  function cambiar<K extends Campo>(
    campo: K,
    valor: DatosVeterinario[K]
  ) {
    setDatos(anterior => ({
      ...anterior,
      [campo]: valor
    }))

    setErrores(anterior => ({
      ...anterior,
      [campo]: undefined
    }))

    setError('')
  }

  function validarCampo(campo: Campo) {
    setErrores(anterior => ({
      ...anterior,
      [campo]: validar(datos)[campo]
    }))
  }

  function atributos(campo: Campo) {
    return {
      'aria-invalid': Boolean(errores[campo]),
      'aria-describedby': errores[campo]
        ? `vet-error-${campo}`
        : undefined,
      onBlur: () => validarCampo(campo)
    }
  }

  function mensaje(campo: Campo) {
    return errores[campo] ? (
      <span
        id={`vet-error-${campo}`}
        className="admin-vet-error"
        role="alert"
      >
        {errores[campo]}
      </span>
    ) : null
  }

  function cambiarDia(dia: string) {
    cambiar(
      'dias',
      DIAS.filter(d =>
        d === dia
          ? !datos.dias.includes(d)
          : datos.dias.includes(d)
      )
    )
  }

  function cambiarEspecie(especie: Especie) {
    cambiar(
      'especies',
      datos.especies.includes(especie)
        ? datos.especies.filter(e => e !== especie)
        : [...datos.especies, especie]
    )
  }

  const [inicio, fin] = datos.horario.split(' - ')

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()

    if (guardando) return

    setError('')

    const nuevosErrores = validar(datos)

    if (
      protegido &&
      veterinario &&
      datos.correo.trim().toLowerCase() !==
        veterinario.correo.trim().toLowerCase()
    ) {
      nuevosErrores.correo =
        'El correo de un integrante original no se puede modificar.'
    }

    setErrores(nuevosErrores)

    if (Object.keys(nuevosErrores).length > 0) {
      setError('Revisa los campos marcados en rojo antes de guardar.')
      return
    }

    setGuardando(true)

    try {
      const usuarios = await listarUsuarios()

      const correoAdministrador = usuarios.some(usuario =>
        usuario.rol === 'admin' &&
        usuario.correo.trim().toLowerCase() ===
          datos.correo.trim().toLowerCase()
      )

      if (correoAdministrador) {
        const mensaje =
          'Este correo pertenece a un administrador y no puede utilizarse para registrar un veterinario.'

        setErrores(anterior => ({
          ...anterior,
          correo: mensaje
        }))

        setError(mensaje)
        return
      }

      await onGuardar({
        ...datos,
        nombre: datos.nombre.trim(),
        titulo: datos.titulo.trim(),
        area: datos.area.trim(),
        descripcion: datos.descripcion.trim(),
        correo: datos.correo.trim().toLowerCase(),
        imagen: datos.imagen.trim() || FOTO_DEFAULT
      })

    } catch (e) {

      const texto = e instanceof Error
        ? e.message
        : mensajeDeError(e)

      if (
        e instanceof ApiError &&
        e.status === 409 &&
        texto.toLowerCase().includes('correo')
      ) {
        setErrores(anterior => ({
          ...anterior,
          correo: texto
        }))
      } else if (
        e instanceof ApiError &&
        e.campo &&
        Object.prototype.hasOwnProperty.call(datos, e.campo)
      ) {
        setErrores(anterior => ({
          ...anterior,
          [e.campo as Campo]: texto
        }))
      }

      setError(texto)

    } finally {
      setGuardando(false)
    }
  }

  return (
    <form
      className="admin-vet-form"
      onSubmit={guardar}
      noValidate
    >
      {error && (
        <div className="admin-vet-alerta" role="alert">
          {error}
        </div>
      )}

      <fieldset disabled={guardando}>

        <div className="admin-vet-campos">

          <label>
            Nombre completo *
            <input
              className="admin-buscador"
              required
              maxLength={100}
              placeholder="Nombre y apellido"
              value={datos.nombre}
              onChange={e => cambiar('nombre', e.target.value)}
              {...atributos('nombre')}
            />
            {mensaje('nombre')}
          </label>

          <label>
            Correo electrónico *
            <input
              className="admin-buscador"
              type="email"
              required
              maxLength={150}
              readOnly={protegido}
              placeholder="correo@ejemplo.cl"
              value={datos.correo}
              onChange={e => cambiar('correo', e.target.value)}
              {...atributos('correo')}
            />
            {mensaje('correo')}
          </label>

          <label>
            Cargo *
            <select
              className="admin-select"
              value={datos.cargo}
              onChange={e => cambiar('cargo', e.target.value as Cargo)}
              {...atributos('cargo')}
            >
              {CARGOS.map(cargo => (
                <option key={cargo} value={cargo}>
                  {cargo}
                </option>
              ))}
            </select>

            <span className="admin-vet-ayuda">
              Solo Médico veterinario habilita la agenda de reservas.
            </span>

            {mensaje('cargo')}
          </label>

          <label>
            Título profesional *
            <input
              className="admin-buscador"
              required
              maxLength={100}
              placeholder="Título profesional"
              value={datos.titulo}
              onChange={e => cambiar('titulo', e.target.value)}
              {...atributos('titulo')}
            />
            {mensaje('titulo')}
          </label>

          <label>
            Área de especialización *
            <input
              className="admin-buscador"
              required
              maxLength={150}
              placeholder="Ej. Dermatología"
              value={datos.area}
              onChange={e => cambiar('area', e.target.value)}
              {...atributos('area')}
            />
            {mensaje('area')}
          </label>

          <label>
            Años de experiencia *
            <input
              className="admin-buscador"
              type="number"
              min={0}
              step={1}
              required
              value={
                Number.isNaN(datos.experiencia)
                  ? ''
                  : datos.experiencia
              }
              onChange={e =>
                cambiar('experiencia', e.target.valueAsNumber)
              }
              {...atributos('experiencia')}
            />
            {mensaje('experiencia')}
          </label>

        </div>

        <label>
          Descripción profesional *
          <textarea
            className="admin-buscador"
            required
            rows={4}
            maxLength={2000}
            placeholder="Describe su experiencia y especialidades..."
            value={datos.descripcion}
            onChange={e => cambiar('descripcion', e.target.value)}
            {...atributos('descripcion')}
          />

          <span className="admin-vet-ayuda">
            {datos.descripcion.length}/2000 caracteres
          </span>

          {mensaje('descripcion')}
        </label>

        <fieldset>
          <legend>
            Especies atendidas
            {datos.cargo === 'Médico veterinario' ? ' *' : ''}
          </legend>

          <div className="admin-vet-checks">
            {ESPECIES.map(especie => (
              <label key={especie}>
                <input
                  type="checkbox"
                  checked={datos.especies.includes(especie)}
                  onChange={() => cambiarEspecie(especie)}
                />
                {especie}
              </label>
            ))}
          </div>

          {mensaje('especies')}
        </fieldset>

        <fieldset>
          <legend>Días de atención *</legend>

          <div className="admin-vet-checks">
            {DIAS.map(dia => (
              <label key={dia}>
                <input
                  type="checkbox"
                  checked={datos.dias.includes(dia)}
                  onChange={() => cambiarDia(dia)}
                />
                {dia}
              </label>
            ))}
          </div>

          <span className="admin-vet-ayuda">
            La clínica atiende únicamente de lunes a viernes.
          </span>

          {mensaje('dias')}
        </fieldset>

        <div className="admin-vet-campos">

          <label>
            Horario de inicio *
            <input
              className="admin-buscador"
              type="time"
              min="09:00"
              max="19:00"
              required
              value={inicio || ''}
              onChange={e =>
                cambiar('horario', `${e.target.value} - ${fin || ''}`)
              }
              {...atributos('horario')}
            />
          </label>

          <label>
            Horario de término *
            <input
              className="admin-buscador"
              type="time"
              min="09:00"
              max="19:00"
              required
              value={fin || ''}
              onChange={e =>
                cambiar('horario', `${inicio || ''} - ${e.target.value}`)
              }
              {...atributos('horario')}
            />
          </label>

        </div>

        {mensaje('horario')}

        <span className="admin-vet-ayuda">
          Horario de la clínica: 09:00 - 19:00 hrs.
        </span>

        <label>
          Ruta o URL de fotografía (opcional)
          <input
            className="admin-buscador"
            maxLength={500}
            placeholder="/img/default-veterinario.png"
            value={datos.imagen}
            onChange={e => cambiar('imagen', e.target.value)}
            {...atributos('imagen')}
          />

          {mensaje('imagen')}

          <span className="admin-vet-ayuda">
            Si no ingresas una fotografía, se asignará la predeterminada.
          </span>
        </label>

        <img
          className="admin-vet-preview"
          src={
            imagenValida(datos.imagen.trim())
              ? datos.imagen.trim() || FOTO_DEFAULT
              : FOTO_DEFAULT
          }
          alt="Vista previa de fotografía"
          onError={e => {
            if (!e.currentTarget.src.endsWith(FOTO_DEFAULT)) {
              e.currentTarget.src = FOTO_DEFAULT
            }
          }}
        />

        {protegido && (
          <p>
            El correo de este integrante original está protegido.
          </p>
        )}

      </fieldset>

      <div className="admin-panel-editar-botones">

        <Boton
          variante="limpiar"
          disabled={guardando}
          onClick={onCancelar}
        >
          Cancelar
        </Boton>

        <Boton
          variante="exportar"
          type="submit"
          disabled={guardando}
        >
          {guardando ? 'Guardando...' : 'Guardar veterinario'}
        </Boton>

      </div>

    </form>
  )
}