// Mirrors the density preference onto <html data-density> (styles in main.css). Runs before mount.
export default defineNuxtPlugin({
  name: 'density',
  dependsOn: ['pinia'],
  setup() {
    const ui = useUiStore()
    watch(() => ui.density, (value) => {
      document.documentElement.dataset.density = value
    }, { immediate: true })
  },
})
