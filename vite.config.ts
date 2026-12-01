import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

/**
 * Fills `connect-src` of the CSP in index.html from the API address used by the build, so the
 * panel can reach its API (HTTP and WebSocket) without hard-coding a host. A relative
 * VITE_API_URL (same origin) needs nothing beyond 'self'. The dev server also allows ws: for HMR.
 */
function cspConnectSrc(env: Record<string, string>, isDev: boolean): Plugin {
  const sources = new Set(["'self'"]);
  for (const value of [env.VITE_API_URL, env.VITE_WS_URL]) {
    if (!value || !/^(https?|wss?):\/\//.test(value)) continue;
    const url = new URL(value);
    sources.add(url.origin);
    // The realtime connection goes to the same host as the API over ws(s).
    const wsProtocol = url.protocol === "https:" || url.protocol === "wss:" ? "wss:" : "ws:";
    sources.add(`${wsProtocol}//${url.host}`);
  }
  if (isDev) {
    sources.add("ws:");
    sources.add("http://localhost:3333");
  }
  return {
    name: "csp-connect-src",
    transformIndexHtml: (html) => html.replace("%CSP_CONNECT_SRC%", [...sources].join(" ")),
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode, command }) => ({
  server: {
    host: "::",
    port: 8080,
    proxy: {
      "/api": {
        // API_PROXY_TARGET lets the panel point at another API (e.g. the demo one on another port).
        target: process.env.API_PROXY_TARGET ?? "http://localhost:3333",
        changeOrigin: true,
      },
    },
    hmr: {
      overlay: false,
    },
  },
  build: {
    sourcemap: false,
    // The "charts" chunk (recharts + d3, ~550 kB) only loads with the dashboard.
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        // Only leaf libraries get their own chunk. Splitting React-dependent libraries apart
        // from React creates circular chunks ("Cannot read properties of undefined (reading
        // 'forwardRef')" at startup); the rest is left to Rollup's dependency-aware split.
        manualChunks(id: string) {
          if (!id.includes("node_modules")) return undefined;
          if (/[\\/](recharts|d3-[^\\/]+|victory-vendor)[\\/]/.test(id)) return "charts";
          if (/[\\/]date-fns[\\/]/.test(id)) return "dates";
          return undefined;
        },
      },
    },
  },
  plugins: [react(), cspConnectSrc(loadEnv(mode, process.cwd(), "VITE_"), command === "serve")],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime", "@tanstack/react-query", "@tanstack/query-core"],
  },
}));
