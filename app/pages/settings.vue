<script setup lang="ts">
// Settings: language, theme, table density (all stored in this browser) and dataset information.
import { MonitorIcon, MoonIcon, Rows3, Rows4, SunIcon } from '@lucide/vue'
import { DENSITIES, type Density } from '~/stores/ui'

definePageMeta({ globalFilters: false })

const { t, locale, setLocale } = useI18n()
useHead({ title: () => t('pages.settings.title') })

const colorMode = useColorMode()
const ui = useUiStore()
const { data: lookups, error: lookupsError, load: loadLookups } = useLookups()
const { date, dateRange, dateTime, number } = useFormat()
loadLookups().catch(() => {})

type Lang = 'ar' | 'en'
type Theme = 'light' | 'dark' | 'system'
const languages = [
  { value: 'ar' as Lang, label: 'العربية', lang: 'ar' },
  { value: 'en' as Lang, label: 'English', lang: 'en' },
]
const themes = computed(() => [
  { value: 'light' as Theme, label: t('theme.light'), icon: SunIcon },
  { value: 'dark' as Theme, label: t('theme.dark'), icon: MoonIcon },
  { value: 'system' as Theme, label: t('theme.system'), icon: MonitorIcon },
])
const densities = computed(() => DENSITIES.map(d => ({ value: d, label: t(`settings.density.${d}`), icon: d === 'compact' ? Rows4 : Rows3 })))

const theme = computed<Theme>({
  get: () => (['light', 'dark', 'system'].includes(colorMode.preference) ? colorMode.preference as Theme : 'system'),
  set: (value) => { colorMode.preference = value },
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('pages.settings.title')" :description="t('pages.settings.description')" />

    <div class="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>{{ t('settings.appearance.title') }}</CardTitle>
          <CardDescription>{{ t('settings.appearance.description') }}</CardDescription>
        </CardHeader>
        <CardContent class="space-y-5">
          <div class="space-y-2">
            <h2 class="text-sm font-medium">{{ t('locale.label') }}</h2>
            <ChoiceGroup name="language" :label="t('locale.label')" :options="languages" :model-value="locale as Lang" @update:model-value="v => setLocale(v)" />
          </div>
          <div class="space-y-2">
            <h2 class="text-sm font-medium">{{ t('theme.label') }}</h2>
            <ChoiceGroup v-model="theme" name="theme" :label="t('theme.label')" :options="themes" />
          </div>
          <div class="space-y-2">
            <h2 class="text-sm font-medium">{{ t('settings.density.label') }}</h2>
            <ChoiceGroup name="density" :label="t('settings.density.label')" :options="densities" :model-value="ui.density" @update:model-value="(v: Density) => (ui.density = v)" />
            <p class="text-xs text-muted-foreground">{{ t('settings.density.hint') }}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{{ t('settings.dataset.title') }}</CardTitle>
          <CardDescription>{{ t('settings.dataset.description') }}</CardDescription>
        </CardHeader>
        <CardContent>
          <ErrorState v-if="lookupsError && !lookups" compact :error="lookupsError" @retry="loadLookups().catch(() => {})" />
          <div v-else-if="!lookups" class="space-y-3" aria-hidden="true">
            <Skeleton v-for="i in 4" :key="i" class="h-5 w-full" />
          </div>
          <dl v-else class="divide-y text-sm tabular-nums">
            <div class="flex justify-between gap-4 py-2">
              <dt class="text-muted-foreground">{{ t('settings.dataset.window') }}</dt>
              <dd>{{ dateRange(lookups.dataset.firstDate, lookups.dataset.anchorDate) }}</dd>
            </div>
            <div class="flex justify-between gap-4 py-2">
              <dt class="text-muted-foreground">{{ t('settings.dataset.anchor') }}</dt>
              <dd>{{ date(lookups.dataset.anchorDate, 'long') }}</dd>
            </div>
            <div class="flex justify-between gap-4 py-2">
              <dt class="text-muted-foreground">{{ t('settings.dataset.generatedAt') }}</dt>
              <dd>{{ dateTime(lookups.dataset.generatedAt) }}</dd>
            </div>
            <div class="flex justify-between gap-4 py-2">
              <dt class="text-muted-foreground">{{ t('settings.dataset.seed') }}</dt>
              <dd>{{ number(lookups.dataset.seed, { useGrouping: false }) }}</dd>
            </div>
          </dl>
          <p class="mt-4 text-xs text-muted-foreground">{{ t('settings.dataset.note') }}</p>
        </CardContent>
      </Card>
    </div>
  </div>
</template>
