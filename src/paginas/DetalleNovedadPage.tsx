
/* =========================================================
    DETALLE DE NOVEDADES

   Funcionalidades:
   - Identificar el artículo desde la URL.
   - Mostrar su información completa.
   - Reutilizar las tarjetas de recomendaciones.
   - Volver a Novedades.
   - Mostrar la sección de solicitar cita.

========================================================= */

import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

// Datos de las publicaciones (novedad-service).
import type { Novedad } from '../data/contenidoNovedades'
import { claveArticulo, obtenerNovedad } from '../services/novedadesService'

// Textos completos de los artículos.
import { DETALLES_NOVEDADES } from '../data/detalleNovedades'

// Molécula desarrollada para nuestra parte.
import { TarjetaRecomendacion } from '../componentes/moleculas/TarjetaRecomendacion'

// Organismo reutilizado del proyecto.
import { SeccionCta } from '../componentes/organismos/SeccionCta'

// Estilos originales adaptados para React.
import '../styles/estilo-detalle-novedad.css'

function DetalleNovedadPage() {

  // Obtenemos el ID desde la URL.
  const [parametros] = useSearchParams()
  const id = parametros.get('articulo')

  // EP3: la noticia se pide a novedad-service
  // Se guarda junto con el id pedido: mientras no coincida con el de la URL, está cargando.
  const [resultado, setResultado] = useState<{ id: string | null; novedad: Novedad | null } | null>(null)

  useEffect(() => {
    let activo = true
    obtenerNovedad(id ?? '').then((encontrada) => {
      if (activo) setResultado({ id, novedad: encontrada })
    })
    return () => {
      activo = false
    }
  }, [id])

  const cargando = resultado?.id !== id
  const novedad = cargando ? null : resultado.novedad

  // Las publicaciones originales tienen además un artículo extendido.
  const clave = novedad ? claveArticulo(novedad.titulo) : null
  const original = clave ? DETALLES_NOVEDADES[clave] : undefined
  const detalle = novedad ? {
    subtitulo: novedad.subtitulo || original?.subtitulo || "",
    parrafo1: novedad.parrafo1 || original?.parrafo1 || "",
    parrafo2: novedad.parrafo2 || original?.parrafo2 || "",
    consejo: novedad.consejo || original?.consejo || "",
    subtituloDos: novedad.subtituloDos || original?.subtituloDos || "",
    parrafo3: novedad.parrafo3 || original?.parrafo3 || "",
    recomendaciones: [
      { texto: novedad.recomendacion1 || original?.recomendaciones[0]?.texto || "", icono: original?.recomendaciones[0]?.icono || "/img/icono-control.png" },
      { texto: novedad.recomendacion2 || original?.recomendaciones[1]?.texto || "", icono: original?.recomendaciones[1]?.icono || "/img/icono-salud.png" },
      { texto: novedad.recomendacion3 || original?.recomendaciones[2]?.texto || "", icono: original?.recomendaciones[2]?.icono || "/img/icono-anotar-dudas.png" },
    ].filter((r) => r.texto.trim()),
  } : undefined

  if (cargando) {
    return (
      <main className="container py-5 text-center">
        <p role="status">Cargando artículo…</p>
      </main>
    )
  }

  // Si el artículo no existe, mostramos un mensaje.
  if (!novedad) {
    return (
      <main className="container py-5 text-center">
        <h1>Artículo no encontrado</h1>

        <p>
          La publicación que buscas no está disponible.
        </p>

        <Link to="/novedades" className="boton-principal">
          Volver a novedades
        </Link>
      </main>
    )
  }

  return (
    <main>

      {/* =========================================
          PRESENTACIÓN DEL ARTÍCULO
      ========================================= */}

      <section className="hero-detalle">
        <div className="burbuja burbuja-1"></div>
        <div className="burbuja burbuja-2"></div>

        <div className="contenedor detalle-hero-contenido">

          <Link
            to="/novedades"
            className="volver-novedades"
          >
            ← Volver a novedades
          </Link>

          <span className="categoria-articulo">
            {novedad.categoria}
          </span>

          <p className="fecha-articulo">
            {novedad.fecha}
          </p>

          <h1>{novedad.titulo}</h1>

          <p className="resumen-articulo">
            {novedad.descripcion}
          </p>

        </div>
      </section>

      {/* =========================================
          IMAGEN PRINCIPAL DEL ARTÍCULO
      ========================================= */}

      <section className="seccion-imagen-articulo">
        <div className="contenedor">
          <div className="imagen-articulo">
            <img
              src={novedad.imagen}
              alt={novedad.alt}
            />
          </div>
        </div>
      </section>

      {/* =========================================
          CONTENIDO DEL ARTÍCULO
      ========================================= */}

      {detalle && (detalle.subtitulo || detalle.parrafo1 || detalle.parrafo2 || detalle.consejo || detalle.subtituloDos || detalle.parrafo3 || detalle.recomendaciones.length > 0) && (
      <section className="seccion-contenido-articulo">
        <div className="contenedor">

          <article className="articulo-contenido">

            <span className="etiqueta-contenido">
              Información para tu mascota
            </span>

            {/* Primer subtítulo */}
            {detalle.subtitulo && <h2>{detalle.subtitulo}</h2>}

            {detalle.parrafo1 && <p>{detalle.parrafo1}</p>}
            {detalle.parrafo2 && <p>{detalle.parrafo2}</p>}

            {/* Consejo destacado */}
            {detalle.consejo && <div className="consejo-destacado">

              <div className="consejo-icono">
                ♡
              </div>

              <div className="consejo-texto">
                <span>Consejo Patitas Felices</span>
                <p>{detalle.consejo}</p>
              </div>

            </div>

            }{/* Segunda parte del artículo */}
            {detalle.subtituloDos && <h2>{detalle.subtituloDos}</h2>}

            {detalle.parrafo3 && <p>{detalle.parrafo3}</p>}

            {/* Tres recomendaciones */}
            {detalle.recomendaciones.length > 0 && <div className="puntos-importantes">

              <h3>Recuerda</h3>

              <div className="grid-puntos">

                {detalle.recomendaciones.map(
                  (recomendacion) => (
                    <TarjetaRecomendacion
                      key={recomendacion.texto}
                      texto={recomendacion.texto}
                      icono={recomendacion.icono}
                    />
                  )
                )}

              </div>

            </div>

          }</article>

        </div>
      </section>
      )}

      {/* =========================================
          VOLVER A NOVEDADES
      ========================================= */}

      <section className="seccion-volver">
        <div className="contenedor">
          <Link to="/novedades" className="boton-volver">
            ← Ver más novedades
          </Link>
        </div>
      </section>

      {/* Sección compartida de solicitar cita */}
      <SeccionCta />

    </main>
  )
}

export default DetalleNovedadPage
