import type { NextConfig } from "next";

// URL del backend Express. Solo la usa el servidor de Next.js; nunca llega al navegador.
const urlBackend = (process.env.BARBEROS_API_URL ?? "http://127.0.0.1:3000").replace(/\/+$/u, "");

const nextConfig: NextConfig = {
  // El navegador llama a /api/* en el mismo origen (puerto 3001) y Next.js
  // reenvía la petición a Express. Así no hace falta habilitar CORS en el backend.
  async rewrites() {
    return [
      {
        source: "/api/:ruta*",
        destination: `${urlBackend}/api/:ruta*`,
      },
    ];
  },
};

export default nextConfig;
