export default defineNuxtPlugin({
  name: 'filter-sync',
  dependsOn: ['pinia'],
  setup() {
    useFilterSync(useRouter())
  },
})
