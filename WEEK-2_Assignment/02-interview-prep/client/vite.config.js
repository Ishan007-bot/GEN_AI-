import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The browser talks to the Vite server on 5174; /api is proxied to Express on 8002.
export default defineConfig({
  plugins: [react()],
  server: { port: 5174, strictPort: true, proxy: { "/api": "http://localhost:8002" } },
});
