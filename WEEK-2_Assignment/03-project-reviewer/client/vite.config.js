import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The browser talks to the Vite server on 5175; /api is proxied to Express on 8003.
export default defineConfig({
  plugins: [react()],
  server: { port: 5175, strictPort: true, proxy: { "/api": "http://localhost:8003" } },
});
