import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";

export default defineConfig({
	build: {
		rollupOptions: {
			output: {
				// Stable vendor chunks: better long-term caching across deploys.
				manualChunks: (id: string) => {
					if (id.includes("node_modules/react-dom") || id.includes("node_modules/react/") || id.includes("node_modules/scheduler")) {
						return "vendor-react";
					}
					if (id.includes("node_modules/@supabase")) {
						return "vendor-supabase";
					}
					return undefined;
				},
			},
		},
	},
	plugins: [
		tanstackStart(),
		nitro(),
		react(),
		tailwindcss(),
		tsConfigPaths(),
	],
});
