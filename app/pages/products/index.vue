<script setup lang="ts">
// Products & Inventory: two tabs (?tab=inventory), one product drawer (?product=).
import ProductDetailSheet from '~/components/products/ProductDetailSheet.vue'

definePageMeta({ permission: 'products.read' })

const { t } = useI18n()
useHead({ title: () => t('pages.products.title') })

const route = useRoute()
const { error: lookupsError, data: lookups, load: loadLookups } = useLookups()
const { update, setPageParam } = useFilterSpec()
loadLookups().catch(() => {})

const { can } = useCan()
type Tab = 'products' | 'inventory'
/** Inventory needs inventory.read; without it the tab is not offered (and ?tab=inventory is ignored). */
const tab = computed<Tab>(() => (route.query.tab === 'inventory' && can('inventory.read') ? 'inventory' : 'products'))

/** Each tab has its own page-level filters and sort, so switching resets them. */
async function setTab(value: string | number) {
  if (value === tab.value) return
  await update({ q: undefined, stockStatuses: [], warehouses: [], packTypes: [], sort: [] })
  await setPageParam('tab', value === 'inventory' ? 'inventory' : undefined)
}

const productId = computed(() => (typeof route.query.product === 'string' ? route.query.product : undefined))
const openProduct = (id: string) => setPageParam('product', id)
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('pages.products.title')" :description="t('pages.products.description')" />
    <GlobalFilterBar :compare="false" />

    <ErrorState v-if="lookupsError && !lookups" :error="lookupsError" @retry="loadLookups().catch(() => {})" />

    <Tabs v-else :model-value="tab" @update:model-value="setTab">
      <TabsList>
        <TabsTrigger value="products">
          {{ t('products.tabs.products') }}
        </TabsTrigger>
        <TabsTrigger v-if="can('inventory.read')" value="inventory">
          {{ t('products.tabs.inventory') }}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="products" class="mt-4">
        <ProductsTab @open="openProduct" />
      </TabsContent>
      <TabsContent v-if="can('inventory.read')" value="inventory" class="mt-4">
        <InventoryTab @open="openProduct" />
      </TabsContent>
    </Tabs>

    <ProductDetailSheet :product-id="productId" @close="setPageParam('product', undefined)" />
  </div>
</template>
