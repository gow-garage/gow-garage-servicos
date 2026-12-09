import { defineConfig } from 'vite'

export default defineConfig({
  // Caminhos RELATIVOS: o mesmo build funciona em /servicos/ (cluster) e em / (local)
  base: './',
  server: {
    port: 5173,
    // npm run dev: /api/... vai para a API local (docker compose up ou dotnet run)
    proxy: {
      // API em outra porta (8080 ocupada)?  API_LOCAL=http://localhost:18080 npm run dev
      '/api': process.env.API_LOCAL ?? 'http://localhost:8080',
    },
  },
})
