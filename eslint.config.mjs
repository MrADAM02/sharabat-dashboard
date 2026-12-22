// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt(
  {
    ignores: ['server/data/**', '.wrangler/**'],
  },
  {
    rules: {
      // Optional TypeScript props are `undefined` by design; this rule predates typed props.
      'vue/require-default-prop': 'off',
    },
  },
)
