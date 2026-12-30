import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode, command }) => {
  const base = command === "build" ? "/WealthTracker/" : "/";
  const env = loadEnv(mode, process.cwd(), "REACT_APP_FIREBASE_");
  const define = { "process.env.PUBLIC_URL": JSON.stringify(base.slice(0, -1)) };
  for (const suffix of [
    "API_KEY", "AUTH_DOMAIN", "PROJECT_ID", "STORAGE_BUCKET", "MESSAGING_SENDER_ID", "APP_ID",
    "APPCHECK_SITE_KEY", "APPCHECK_PROVIDER", "AI_MODEL",
  ]) {
    const key = "REACT_APP_FIREBASE_" + suffix;
    define["process.env." + key] = JSON.stringify(env[key] || "");
  }
  return {
    base, define,
    worker: {
      format: "es",
      rollupOptions: { output: {
        entryFileNames: "static/js/[name].[hash].js",
        chunkFileNames: "static/js/[name].[hash].js",
      } },
    },
    esbuild: { jsx: "automatic" },
    build: {
      outDir: process.env.BUILD_PATH || "build",
      emptyOutDir: !process.env.BUILD_PATH,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (/[/\\]node_modules[/\\](react|react-dom|scheduler)[/\\]/.test(id)) return "react";
          },
          entryFileNames: "static/js/main.[hash].js",
          chunkFileNames: "static/js/[name].[hash].js",
          assetFileNames: asset => asset.names[0]?.endsWith(".css")
            ? "static/css/[name].[hash][extname]" : "static/media/[name].[hash][extname]",
        },
      },
    },
    plugins: [{
      name: "shell-assets",
      // Wait until Vite removes empty JS entries created for shared route styles.
      generateBundle: {
        order: "post",
        handler(_, bundle) {
          const files = Object.fromEntries(Object.keys(bundle).map(file => [file, base + file]));
          this.emitFile({ type: "asset", fileName: "asset-manifest.json", source: JSON.stringify({ files }) });
        },
      },
    }],
  };
});
