import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'legal-anchors/index': 'src/legal-anchors/index.ts',
    'severance/index': 'src/severance/index.ts',
    'notary/index': 'src/notary/index.ts',
    'tax/index': 'src/tax/index.ts',
  },
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  clean: true,
  splitting: false,
  treeshake: true,
  target: 'es2022',
  platform: 'neutral',
  outDir: 'dist',
});
