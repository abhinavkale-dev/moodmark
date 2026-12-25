import { defineConfig } from "tsup";
export default defineConfig({ entry: ["src/index.ts", "src/react.ts", "src/tab.ts", "src/icons.ts", "src/icons-react.ts", "src/worlds/index.ts"], format: "esm", splitting: true, clean: true, minify: true, target: "es2022", external: ["react", "three"] });
