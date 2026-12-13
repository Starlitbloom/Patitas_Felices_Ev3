/* PÁGINA (contenedor) — "¿Olvidaste tu contraseña?" (/recuperar).
   Dos pasos en la misma página:
   1. La persona escribe su correo → auth-service le envía un código de 6 dígitos
      (vence en 10 minutos).
   2. Escribe el código y su contraseña nueva → auth-service la cambia y
      se vuelve al login.
   Los errores del backend (código incorrecto, vencido, muchos intentos)
   se muestran en el campo que indica el backend ({ campo, mensaje }). */
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError, mensajeDeError } from '../services/api'
import { restablecerPassword, solicitarCodigo } from '../services/recuperacionService'
import { validarCodigo, validarConfirmacion, validarCorreo, validarPassword } from '../utils/validaciones'
import { CampoFormulario } from '../componentes/moleculas/CampoFormulario'
import { Boton } from '../componentes/atomos/Boton'

type Campo = 'correo' | 'codigo' | 'password' | 'confirmacion'
type Errores = Partial<Record<Campo, string | null>>

export default function RecuperarPasswordPage() {
  const navigate = useNavigate()
  const [paso, setPaso] = useState<1 | 2>(1)
  const [correo, setCorreo] = useState('')
  const [codigo, setCodigo] = useState('')
  const [password, setPassword] = useState('')
  const [confirmacion, setConfirmacion] = useState('')
  const [errores, setErrores] = useState<Errores>({})
  const [aviso, setAviso] = useState<string | null>(null)
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const cambiar = (campo: Campo, setter: (v: string) => void) => (valor: string) => {
    setter(valor)
    setErrores((prev) => ({ ...prev, [campo]: null }))
    setErrorGeneral(null)
  }

  /** Muestra el error del backend en su campo o arriba del formulario. */
  const mostrarError = (error: unknown) => {
    if (error instanceof ApiError && error.campo && ['correo', 'codigo', 'password'].includes(error.campo)) {
      setErrores({ [error.campo]: error.message })
    } else {
      setErrorGeneral(mensajeDeError(error))
    }
  }

  const pedirCodigo = async (e?: FormEvent) => {
    e?.preventDefault()
    const errorCorreo = validarCorreo(correo)
    setErrores({ correo: errorCorreo })
    if (errorCorreo) return
    setEnviando(true)
    try {
      setAviso(await solicitarCodigo(correo))
      setPaso(2)
    } catch (error) {
      mostrarError(error)
    } finally {
      setEnviando(false)
    }
  }

  const cambiarPassword = async (e: FormEvent) => {
    e.preventDefault()
    const nuevos: Errores = {
      codigo: validarCodigo(codigo),
      password: validarPassword(password),
      confirmacion: validarConfirmacion(password, confirmacion),
    }
    setErrores(nuevos)
    if (nuevos.codigo || nuevos.password || nuevos.confirmacion) return
    setEnviando(true)
    try {
      const mensaje = await restablecerPassword(correo, codigo, password)
      navigate('/login', { replace: true, state: { aviso: mensaje } })
    } catch (error) {
      mostrarError(error)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="login-split">
      <div className="login-split-imagen">
        <img src="/img/gato-saltando.jpg" alt="Gato saltando" />
        <div className="login-split-overlay" />
        <div className="login-split-texto">
          <span className="hero-etiqueta">Veterinaria Patitas Felices</span>
          <h2>Recupera tu cuenta</h2>
          <p>Te enviaremos un código a tu correo para que crees una contraseña nueva.</p>
        </div>
      </div>

      <div className="login-split-formulario">
        {paso === 1 ? (
          <form className="tarjeta-formulario tarjeta-formulario--plana" onSubmit={pedirCodigo} noValidate aria-label="Recuperar contraseña">
            <div className="formulario-cabecera formulario-cabecera--izq">
              <h1>¿Olvidaste tu contraseña?</h1>
              <p>Escribe el correo de tu cuenta y te enviaremos un código de 6 dígitos. El código vence en 10 minutos.</p>
            </div>

            {errorGeneral && (
              <p className="recuperar-aviso recuperar-aviso--error" role="alert">
                {errorGeneral}
              </p>
            )}

            <CampoFormulario
              id="correo"
              etiqueta="Correo"
              tipo="email"
              icono="✉"
              valor={correo}
              onCambio={cambiar('correo', setCorreo)}
              error={errores.correo}
              placeholder="tu-correo@duoc.cl"
              maxLength={100}
              autoComplete="email"
            />

            <Boton type="submit" variante="degradado" flecha disabled={enviando}>
              {enviando ? 'Enviando código…' : 'Enviar código'}
            </Boton>
          </form>
        ) : (
          <form className="tarjeta-formulario tarjeta-formulario--plana" onSubmit={cambiarPassword} noValidate aria-label="Crear contraseña nueva">
            <div className="formulario-cabecera formulario-cabecera--izq">
              <h1>Crea tu contraseña nueva</h1>
              <p>
                Escribe el código que enviamos a <strong>{correo.trim()}</strong> y tu contraseña nueva.
              </p>
            </div>

            {aviso && (
              <p className="recuperar-aviso" role="status">
                {aviso}
              </p>
            )}
            {errorGeneral && (
              <p className="recuperar-aviso recuperar-aviso--error" role="alert">
                {errorGeneral}
              </p>
            )}

            <CampoFormulario
              id="codigo"
              etiqueta="Código de 6 dígitos"
              icono="🔢"
              valor={codigo}
              onCambio={cambiar('codigo', (v) => setCodigo(v.replace(/\D/g, '')))}
              error={errores.codigo}
              placeholder="123456"
              maxLength={6}
              autoComplete="one-time-code"
            />
            <CampoFormulario
              id="password"
              etiqueta="Contraseña nueva"
              tipo="password"
              icono="🔒"
              valor={password}
              onCambio={cambiar('password', setPassword)}
              error={errores.password}
              placeholder="Entre 4 y 10 caracteres"
              maxLength={10}
              autoComplete="new-password"
            />
            <CampoFormulario
              id="confirmacion"
              etiqueta="Repite la contraseña"
              tipo="password"
              icono="🔒"
              valor={confirmacion}
              onCambio={cambiar('confirmacion', setConfirmacion)}
              error={errores.confirmacion}
              placeholder="Repite la contraseña nueva"
              maxLength={10}
              autoComplete="new-password"
            />

            <Boton type="submit" variante="degradado" flecha disabled={enviando}>
              {enviando ? 'Guardando…' : 'Cambiar contraseña'}
            </Boton>

            <p className="recuperar-reenviar">
              ¿No te llegó?{' '}
              <button type="button" className="recuperar-enlace" onClick={() => pedirCodigo()} disabled={enviando}>
                Enviar otro código
              </button>{' '}
              ·{' '}
              <button
                type="button"
                className="recuperar-enlace"
                onClick={() => {
                  setPaso(1)
                  setAviso(null)
                  setErrores({})
                  setErrorGeneral(null)
                }}
              >
                Cambiar correo
              </button>
            </p>
          </form>
        )}

        <p className="formulario-pie">
          ¿Te acordaste? <Link to="/login">Volver a iniciar sesión</Link>
        </p>
      </div>
    </main>
  )
}
