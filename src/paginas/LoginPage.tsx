/* PÁGINA (contenedor) — Inicio de sesión (antes login.html).
   El formulario solo valida y avisa; esta página decide qué hacer:
   autenticar con el contexto y redirigir según el rol.
   EP3: el correo y la contraseña se verifican en auth-service, que
   devuelve el token JWT y el rol del usuario. */
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { FormularioLogin, type DatosLogin, type ErrorLogin } from '../componentes/organismos/FormularioLogin'

export default function LoginPage() {
  const { iniciarSesion } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const estado = location.state as { desde?: string; aviso?: string } | null
  const desde = estado?.desde
  const aviso = estado?.aviso // ej: "Tu contraseña fue cambiada..." (viene de /recuperar)

  const manejarLogin = async ({ correo, password }: DatosLogin): Promise<ErrorLogin | void> => {
    const resultado = await iniciarSesion(correo, password)
    if (!resultado.ok) return { campo: resultado.campo as ErrorLogin['campo'], mensaje: resultado.mensaje }
    // Personal de la clínica (admin o recepcionista) va al panel;
    // el dueño de mascota vuelve a la página que quería ver o a su perfil
    const esPersonal = resultado.dato.rol === 'admin' || resultado.dato.rol === 'recepcionista'
    navigate(esPersonal ? '/admin' : (desde ?? '/perfil'), { replace: true })
  }

  return (
    <main className="login-split">
      <div className="login-split-imagen">
        <img src="/img/gato-saltando.jpg" alt="Gato saltando" />
        <div className="login-split-overlay" />
        <div className="login-split-texto">
          <span className="hero-etiqueta">Veterinaria Patitas Felices</span>
          <h2>Bienvenido de vuelta</h2>
          <p>Porque tu mascota también es familia, aquí puedes cuidar cada detalle de su bienestar sin salir de casa.</p>
        </div>
      </div>

      <div className="login-split-formulario">
        {aviso && (
          <p className="recuperar-aviso" role="status">
            {aviso}
          </p>
        )}
        <FormularioLogin onSubmit={manejarLogin} />
        <p className="formulario-pie formulario-pie--olvido">
          <Link to="/recuperar">¿Olvidaste tu contraseña?</Link>
        </p>
        <p className="formulario-pie">
          ¿No tienes cuenta? <Link to="/registro" state={{ desde }}>Regístrate aquí</Link>
        </p>
      </div>
    </main>
  )
}
