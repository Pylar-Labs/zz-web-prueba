// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import react from '@astrojs/react';

// Dominio de producción que Vercel pone en el build (sin https://). Sin él no hay URLs absolutas.
const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export default defineConfig({
  site: domain ? `https://${domain}` : undefined,
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
  }
});