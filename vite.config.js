import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_')
  let predictionProxy = {}

  try {
    const endpoint = new URL(env.VITE_PREDICTION_API_URL ?? '')
    const isLocalhost =
      endpoint.hostname === 'localhost' || endpoint.hostname === '127.0.0.1'
    if (endpoint.protocol === 'https:' || (isLocalhost && endpoint.protocol === 'http:')) {
      predictionProxy = {
        '/__prediction_api': {
          target: endpoint.origin,
          changeOrigin: true,
          secure: endpoint.protocol === 'https:',
          rewrite: () => `${endpoint.pathname}${endpoint.search}`,
        },
      }
    }
  } catch {
    // The prediction service reports missing or invalid endpoint configuration.
  }

  return {
    plugins: [react()],
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true,
      proxy: predictionProxy,
    },
  }
})
