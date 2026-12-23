import { defineConfig } from "tsup";
export default defineConfig({ entry: ["src/index.ts", "src/react.ts", "src/tab.ts"], format: "esm", splitting: true, clean: true, minify: true, target: "es2022", external: ["react"] });
