import { configureApi } from '~/services/api/client'

export default defineNuxtPlugin(() => {
  configureApi({ baseURL: useRuntimeConfig().public.apiBase })
})
