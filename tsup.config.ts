import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  dts: true,
  sourcemap: true,
  clean: true,
  minify: false,
  treeshake: true,
  // lodash is declared as a runtime dependency and left external.
  // snakecase-keys is ESM-only, so we bundle it into both outputs to
  // guarantee clean CJS + ESM interop for consumers.
  noExternal: ["snakecase-keys"],
  outExtension({ format }) {
    return { js: format === "cjs" ? ".cjs" : ".js" };
  },
});
