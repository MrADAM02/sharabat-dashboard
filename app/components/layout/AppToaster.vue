<script setup lang="ts">
// vue-sonner's Toaster, loaded with the first toast (see app/lib/notify.ts).
import { Toaster } from '@/components/ui/sonner'
import { toasterMounted } from '~/lib/notify'
import 'vue-sonner/style.css'

defineProps<{ dir: 'rtl' | 'ltr' }>()
onMounted(toasterMounted)
</script>

<template>
  <!-- Toasts sit on the inline-end side: bottom-left in Arabic, bottom-right in English. -->
  <Toaster :dir="dir" :position="dir === 'rtl' ? 'bottom-left' : 'bottom-right'" rich-colors />
</template>
