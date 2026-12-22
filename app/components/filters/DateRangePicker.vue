<script setup lang="ts">
// Global date range: presets apply at once; a custom range is picked on the calendar, then applied.
// Dates are Riyadh calendar dates (IsoDate); the calendar is Gregorian in both locales and the week
// starts on Sunday, as in Saudi Arabia.
import { CalendarRange, Check } from '@lucide/vue'
import { type DateValue, parseDate } from '@internationalized/date'
import type { DateRange } from 'reka-ui'
import type { IsoDate } from '#shared/types/common'
import { matchPreset, presetRange, RANGE_PRESETS, type RangePreset } from '#shared/utils/date-presets'
import { INTL_LOCALES } from '~/composables/useFormat'

const props = defineProps<{ from: IsoDate, to: IsoDate, today: IsoDate, firstDate: IsoDate }>()
const emit = defineEmits<{ change: [range: { from: IsoDate, to: IsoDate }] }>()
const { t, locale } = useI18n()
const { dateRange } = useFormat()

const open = ref(false)
const wide = useMediaQuery('(min-width: 640px)')
const dataWindow = computed(() => ({ today: props.today, firstDate: props.firstDate }))
const current = computed(() => matchPreset(props, dataWindow.value))
const rangeText = computed(() => dateRange(props.from, props.to))
const calendarLocale = computed(() => INTL_LOCALES[locale.value as keyof typeof INTL_LOCALES] ?? INTL_LOCALES.ar)

// shallowRef: a deep ref would unwrap the calendar-date classes (and drop their private fields).
const draft = shallowRef<DateRange>({ start: undefined, end: undefined })
const placeholder = shallowRef<DateValue>()
const draftComplete = computed(() => !!draft.value.start && !!draft.value.end)
const draftText = computed(() =>
  draft.value.start && draft.value.end ? dateRange(draft.value.start.toString(), draft.value.end.toString()) : t('filters.pickEnd'))

watch(open, (isOpen) => {
  if (!isOpen) return
  const end = parseDate(props.to)
  draft.value = { start: parseDate(props.from), end }
  // Two months side by side end on the selected range's last month.
  placeholder.value = wide.value ? end.subtract({ months: 1 }) : end
})

function applyPreset(preset: RangePreset) {
  emit('change', presetRange(preset, dataWindow.value))
  open.value = false
}

function applyDraft() {
  if (!draft.value.start || !draft.value.end) return
  emit('change', { from: draft.value.start.toString(), to: draft.value.end.toString() })
  open.value = false
}
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <!-- The accessible name starts with the visible text (WCAG 2.5.3), with the label and dates around it. -->
      <Button variant="outline" size="sm" :title="rangeText">
        <CalendarRange data-icon="inline-start" aria-hidden="true" />
        <span class="sr-only">{{ t('filters.dateRange') }}: </span>
        <span class="tabular-nums">{{ current === 'custom' ? rangeText : t(`filters.presets.${current}`) }}</span>
        <span v-if="current !== 'custom'" class="sr-only"> ({{ rangeText }})</span>
      </Button>
    </PopoverTrigger>
    <PopoverContent align="start" class="w-auto max-w-[calc(100vw-2rem)] p-0">
      <div class="flex flex-col sm:flex-row">
        <ul class="flex flex-wrap gap-1 border-b p-2 sm:w-40 sm:flex-col sm:flex-nowrap sm:border-e sm:border-b-0" :aria-label="t('filters.presetsLabel')">
          <li v-for="preset in RANGE_PRESETS" :key="preset">
            <Button
              variant="ghost"
              size="sm"
              class="w-full justify-between"
              :class="current === preset ? 'bg-accent text-accent-foreground' : ''"
              :aria-pressed="current === preset"
              @click="applyPreset(preset)"
            >
              {{ t(`filters.presets.${preset}`) }}
              <Check v-if="current === preset" class="size-3.5" aria-hidden="true" />
            </Button>
          </li>
        </ul>
        <div class="flex flex-col">
          <LazyRangeCalendar
            v-model="draft"
            v-model:placeholder="placeholder"
            :locale="calendarLocale"
            :week-starts-on="0"
            :number-of-months="wide ? 2 : 1"
            :min-value="parseDate(firstDate)"
            :max-value="parseDate(today)"
            fixed-weeks
          />
          <div class="flex items-center justify-between gap-3 border-t p-3">
            <span class="text-sm text-muted-foreground tabular-nums" aria-live="polite">{{ draftText }}</span>
            <div class="flex gap-2">
              <Button variant="ghost" size="sm" @click="open = false">{{ t('common.cancel') }}</Button>
              <Button size="sm" :disabled="!draftComplete" @click="applyDraft">{{ t('common.apply') }}</Button>
            </div>
          </div>
        </div>
      </div>
    </PopoverContent>
  </Popover>
</template>
