import { defineConfig } from '@rsbuild/core'

export default defineConfig({
  source: {
    entry: {
      'mfa': {
        import: './packages/sdk/index.ts',
        html: false,
      },
      'mfa-input': {
        import: './packages/components/primitives/input.ts',
        html: false,
      },
    },
  },
  output: {
    target: 'web',
    distPath: {
      root: 'dist',
      js: '',
    },
    filename: {
      js: '[name].js',
    },
    filenameHash: false,
    cleanDistPath: true,
    sourceMap: true,
    polyfill: 'off',
  },
  tools: {
    rspack: {
      output: {
        library: {
          type: 'modern-module',
        },
      },
      optimization: {
        avoidEntryIife: true,
        concatenateModules: false,
      },
    },
  },
})
