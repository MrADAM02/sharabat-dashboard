// Toasts without vue-sonner in the entry chunk: the library and <AppToaster> load on the first toast.
// Use notify.success(…) etc. instead of importing `toast` from vue-sonner.
import { ref } from 'vue'
import type { ExternalToast } from 'vue-sonner'

type Kind = 'message' | 'success' | 'error' | 'warning' | 'info'

/** Set on the first toast; app.vue then mounts <LazyAppToaster>. */
export const toasterRequested = ref(false)

let markMounted: () => void = () => {}
const toasterReady = new Promise<void>(resolve => (markMounted = resolve))
/** Called by <AppToaster> once vue-sonner's Toaster is mounted (toasts sent earlier would be lost). */
export const toasterMounted = () => markMounted()

async function show(kind: Kind, title: string, options?: ExternalToast) {
  toasterRequested.value = true
  const [{ toast }] = await Promise.all([import('vue-sonner'), toasterReady])
  if (kind === 'message') toast(title, options)
  else toast[kind](title, options)
}

export const notify = {
  message: (title: string, options?: ExternalToast) => show('message', title, options),
  success: (title: string, options?: ExternalToast) => show('success', title, options),
  error: (title: string, options?: ExternalToast) => show('error', title, options),
  warning: (title: string, options?: ExternalToast) => show('warning', title, options),
  info: (title: string, options?: ExternalToast) => show('info', title, options),
}
