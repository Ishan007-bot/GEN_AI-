import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The browser talks to Vite on 5177; /api is proxied to Express on 8013.
export default defineConfig({
  plugins: [react()],
  server: { port: 5177, strictPort: true, proxy: { "/api": "http://localhost:8013" } },
});
