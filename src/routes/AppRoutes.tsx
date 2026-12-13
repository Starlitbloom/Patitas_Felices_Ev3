
/* =========================================================
   Mapa de rutas de la aplicación (React Router).
   Cada <Route> reemplaza a un archivo .html de la EP1.
   Las páginas de mascotas, citas y contenido usan
   PaginaPendiente hasta que cada integrante migre la suya.
========================================================= */
import type { ReactNode } from 'react'
import { Route, Routes } from 'react-router-dom'
import { PlantillaPublica } from '../componentes/plantillas/PlantillaPublica'
import { PlantillaAdmin } from '../componentes/plantillas/PlantillaAdmin'
import { RutaProtegida } from './RutaProtegida'
import InicioPage from '../paginas/InicioPage'
import LoginPage from '../paginas/LoginPage'
import RegistroPage from '../paginas/RegistroPage'
import RecuperarPasswordPage from '../paginas/RecuperarPasswordPage'
import CalificarPage from '../paginas/CalificarPage'
import PerfilPage from '../paginas/PerfilPage'
import NoEncontradoPage from '../paginas/NoEncontradoPage'
import EquipoPage from '../paginas/EquipoPage'
import MisMascotasPage from '../paginas/MisMascotasPage'
import DetalleMascotaPage from '../paginas/DetalleMascotaPage'
import MascotasAdminPage from '../paginas/admin/MascotasPage'
import DetalleVeterinarioPage from '../paginas/DetalleVeterinarioPage'
import DashboardPage from '../paginas/admin/DashboardPage'
import UsuariosPage from '../paginas/admin/UsuariosPage'
import DetalleUsuarioPage from '../paginas/admin/DetalleUsuarioPage'
import ReportesPage from '../paginas/admin/ReportesPage'
import AgendaPage from '../paginas/admin/AgendaPage'
import VeterinariosAdminPage from '../paginas/admin/VeterinariosAdminPage'
import CitasPage from '../paginas/admin/CitasPage'
import MensajesPage from '../paginas/admin/MensajesPage'
import NovedadesAdminPage from '../paginas/admin/NovedadesAdminPage'
import RecordatoriosPage from '../paginas/admin/RecordatoriosPage'
import MisMensajesPage from '../paginas/MisMensajesPage'

/* =========================================================
   NOSOTROS
   Importamos nuestra página desarrollada en React.
========================================================= */
import NosotrosPage from '../paginas/NosotrosPage'
import NovedadesPage from '../paginas/NovedadesPage'
import MisCitasPage from '../paginas/MisCitasPage'
import DetalleNovedadPage from '../paginas/DetalleNovedadPage'
import ContactoPage from '../paginas/ContactoPage'
import SolicitarCitaPage from '../paginas/SolicitarCitaPage'


/** Atajo: envuelve una página que solo puede ver el administrador. */
function SoloAdmin({ children }: { children: ReactNode }) {
  return <RutaProtegida roles={['admin']}>{children}</RutaProtegida>
}

export function AppRoutes() {
  return (
    <Routes>
      {/* ---------- Sitio público ---------- */}
      <Route element={<PlantillaPublica />}>
        <Route path="/" element={<InicioPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/registro" element={<RegistroPage />} />
        <Route path="/recuperar" element={<RecuperarPasswordPage />} />
        {/* Encuesta de satisfacción: la abre el QR del carnet de la mascota */}
        <Route path="/calificar" element={<CalificarPage />} />
        {/* Vista nueva EP2: equipo veterinario con filtros y detalle con parámetro */}
        <Route path="/equipo" element={<EquipoPage />} />
        <Route path="/equipo/:id" element={<DetalleVeterinarioPage />} />
        <Route
          path="/perfil"
          element={
            <RutaProtegida>
              <PerfilPage />
            </RutaProtegida>
          }
        />

        {/* Pendientes de migrar (contenido) */}

        {/* NOSOTROS: página migrada a React */}
        <Route path="/nosotros" element={<NosotrosPage />} />

        {/* NOVEDADES: página migrada a React */}
        <Route path="/novedades" element={<NovedadesPage />} />

        {/* DETALLE DE NOVEDADES */}
        <Route path="/detalle-novedad" element={<DetalleNovedadPage />} />

        {/* CONTACTO: página migrada a React */}
        <Route path="/contacto" element={<ContactoPage />} />
        {/* EP3: mensajes enviados por el usuario y respuestas de la clínica (contacto-service) */}
        <Route path="/mis-mensajes" element={<RutaProtegida><MisMensajesPage /></RutaProtegida>} />

        {/* MASCOTAS */}
        <Route path="/mascotas" element={<RutaProtegida><MisMascotasPage /></RutaProtegida>} />
        <Route path="/mascotas/:id" element={<RutaProtegida><DetalleMascotaPage /></RutaProtegida>} />

        {/* Pendientes de migrar (citas) */}

        {/* SOLICITAR CITA: página migrada a React */}
        <Route path="/solicitar-cita" element={<SolicitarCitaPage />} />

        {/* MIS CITAS: página migrada a React */}
        <Route path="/mis-citas" element={<RutaProtegida><MisCitasPage /></RutaProtegida>}/>

        <Route path="*" element={<NoEncontradoPage />} />
      </Route>

      {/* ---------- Panel de la clínica (administrador y recepcionista) ----------
           Usuarios y reportes: solo administrador.
           Citas y mascotas: administrador y recepcionista (según el caso). */}
      <Route
        path="/admin"
        element={
          <RutaProtegida roles={['admin', 'recepcionista']}>
            <PlantillaAdmin />
          </RutaProtegida>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="usuarios" element={<SoloAdmin><UsuariosPage /></SoloAdmin>} />
        <Route path="usuarios/:id" element={<SoloAdmin><DetalleUsuarioPage /></SoloAdmin>} />
        <Route path="reportes" element={<SoloAdmin><ReportesPage /></SoloAdmin>} />
        <Route path="mascotas" element={<MascotasAdminPage />} />
        <Route path="citas" element={<CitasPage />} />
        <Route path="agenda" element={<AgendaPage />} />
        <Route path="veterinarios" element={<SoloAdmin><VeterinariosAdminPage /></SoloAdmin>} />
        {/* EP3: bandeja de contacto (contacto-service) — admin y recepcionista */}
        <Route path="mensajes" element={<MensajesPage />} />
        {/* EP3: novedades del sitio (novedad-service) — solo admin */}
        <Route path="novedades" element={<SoloAdmin><NovedadesAdminPage /></SoloAdmin>} />
        <Route path="recordatorios" element={<RecordatoriosPage />} />
      </Route>
    </Routes>
  )
}
