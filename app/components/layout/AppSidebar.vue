<script setup lang="ts">
import { useSidebar } from '@/components/ui/sidebar'
import { navSections } from '~/lib/navigation'

const { t } = useI18n()
const route = useRoute()
const { setOpenMobile } = useSidebar()
const { can } = useCan()

/** Only what the role may open; empty sections disappear. */
const sections = computed(() => navSections
  .map(s => ({ ...s, items: s.items.filter(i => !i.permission || can(i.permission)) }))
  .filter(s => s.items.length))

// shadcn's mobile drawer stays open on navigation; close it so the new page is visible.
watch(() => route.path, () => setOpenMobile(false))

function isActive(to: string) {
  return to === '/' ? route.path === '/' : route.path === to || route.path.startsWith(`${to}/`)
}
</script>

<template>
  <!-- side="left" is the inline-start side in shadcn-vue's RTL mode (right in Arabic). -->
  <Sidebar side="left" collapsible="icon">
    <!-- One nav landmark around the home link and the sections, so no sidebar content sits outside a landmark. -->
    <nav :aria-label="t('nav.main')" class="flex min-h-0 flex-1 flex-col">
      <SidebarHeader class="h-14 justify-center border-b border-sidebar-border">
        <NuxtLink to="/" class="rounded-md px-1 outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring">
          <BrandMark class="group-data-[collapsible=icon]:hidden" />
          <BrandMark :show-name="false" class="hidden group-data-[collapsible=icon]:flex" />
        </NuxtLink>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup v-for="section in sections" :key="section.labelKey">
          <SidebarGroupLabel>{{ t(section.labelKey) }}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem v-for="item in section.items" :key="item.to">
                <SidebarMenuButton as-child :is-active="isActive(item.to)" :tooltip="t(item.labelKey)">
                  <NuxtLink :to="item.to" :aria-current="isActive(item.to) ? 'page' : undefined">
                    <component :is="item.icon" />
                    <span>{{ t(item.labelKey) }}</span>
                  </NuxtLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </nav>

    <SidebarRail />
  </Sidebar>
</template>
