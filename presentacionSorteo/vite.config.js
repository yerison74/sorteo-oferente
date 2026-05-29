import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const dir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  publicDir: "../public",
  server: {
    fs: {
      allow: [".."],
    },
  },
  resolve: {
    alias: {
      "@supabase/supabase-js": path.resolve(
        dir,
        "node_modules/@supabase/supabase-js"
      ),
    },
  },
  optimizeDeps: {
    include: ["@supabase/supabase-js"],
  },
});
