import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The browser talks to Vite on 5176; /api is proxied to Express on 8012.
export default defineConfig({
  plugins: [react()],
  server: { port: 5176, strictPort: true, proxy: { "/api": "http://localhost:8012" } },
});
