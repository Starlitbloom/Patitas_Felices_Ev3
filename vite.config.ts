/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Configuración de Vite + Vitest en un solo archivo.
// - plugins: habilita JSX/TSX y el refresco rápido de React.
// - test: configuración de Vitest (entorno jsdom para simular el navegador).
export default defineConfig({
  plugins: [react()],
  // - server.host: el sitio también se abre desde el celular en la misma red WiFi
  //   (http://IP-del-computador:5173), por ejemplo al escanear el QR del carnet.
  // - server.proxy: desde el celular las llamadas van a /gateway/... y Vite las reenvía al
  //   api-gateway del computador. Se quita el encabezado Origin para que los microservicios
  //   no las rechacen por CORS (para ellos es una llamada del mismo computador).
  server: {
    host: true,
    proxy: {
      '/gateway': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
        rewrite: (ruta) => ruta.replace(/^\/gateway/, ''),
        configure: (proxy) => {
          proxy.on('proxyReq', (peticion) => peticion.removeHeader('origin'))
        },
      },
    },
  },
  test: {
    globals: true, // permite usar describe/it/expect sin importarlos
    environment: 'jsdom', // simula window, document y localStorage
    setupFiles: './src/setupTests.ts', // se ejecuta antes de cada archivo de pruebas
    css: false, // las pruebas no necesitan procesar CSS
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'], // resumen en consola + reporte HTML en /coverage
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/main.tsx', // solo monta la app
        'src/vite-env.d.ts',
        'src/setupTests.ts',
        'src/**/*.test.{ts,tsx}',
        'src/tests/**', // ayudantes de las pruebas
        'src/types/**', // solo declaraciones de tipos, sin lógica
        'src/data/regiones.ts', // catálogo estático
      ],
    },
  },
})
