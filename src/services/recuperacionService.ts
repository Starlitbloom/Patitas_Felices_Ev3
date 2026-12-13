/* =========================================================
   recuperacionService — "¿Olvidaste tu contraseña?"
   auth-service (a través del gateway):
   1. POST /auth/recuperar  { correo }  → envía un código de 6 dígitos al correo
      (vence en 10 minutos; se puede pedir otro después de 1 minuto).
   2. POST /auth/restablecer { correo, codigo, password } → cambia la contraseña
      (máximo 5 intentos por código).
   No requieren sesión, por eso van sin token.
========================================================= */
import { pedir } from './api'

interface Respuesta {
  mensaje: string
}

/** Pide el código. Responde lo mismo aunque el correo no exista (así no se revela quién tiene cuenta). */
export async function solicitarCodigo(correo: string): Promise<string> {
  const { mensaje } = await pedir<Respuesta>('auth', '/auth/recuperar', {
    metodo: 'POST',
    cuerpo: { correo: correo.trim() },
    sinToken: true,
  })
  return mensaje
}

/** Cambia la contraseña con el código recibido por correo. */
export async function restablecerPassword(correo: string, codigo: string, password: string): Promise<string> {
  const { mensaje } = await pedir<Respuesta>('auth', '/auth/restablecer', {
    metodo: 'POST',
    cuerpo: { correo: correo.trim(), codigo: codigo.trim(), password },
    sinToken: true,
  })
  return mensaje
}
