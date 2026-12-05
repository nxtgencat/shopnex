import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { fileURLToPath, URL } from 'node:url'
import { testEndpointsPlugin } from './src/server/test-endpoints-vite'

const appDir = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, appDir, ''))
  return {
    envDir: appDir,
    // Reserved by the admin's Caddy: /assets/* and /fonts/* belong to it, so built files are emitted under /static/.
    // The app itself stays at the origin root (base '/'), so a URL is never prefixed with /static/.
    build: { assetsDir: 'static' },
    server: { port: 4321 },
    resolve: {
      tsconfigPaths: true,
      alias: [{ find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) }],
    },
    plugins: [tanstackStart(), tailwindcss(), react(), testEndpointsPlugin()],
  }
})
