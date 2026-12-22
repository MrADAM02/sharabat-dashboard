<script setup lang="ts">
// Users & Roles: staff list and the role → permission matrix. Matrix edits are a local draft (the
// mock API is stateless and keeps enforcing the built-in roles); a banner says so.
import { Info, RotateCcw } from '@lucide/vue'
import type { UserDto } from '#shared/types/dto/access'
import { accessApi } from '~/services/api/access'

definePageMeta({ permission: 'users.read', globalFilters: false })

const { t } = useI18n()
useHead({ title: () => t('pages.users.title') })

const { text } = useLookups()
const { relative, number } = useFormat()
const access = useAccessStore()
const { can } = useCan()

const users = useApiQuery(signal => accessApi.users(signal), { watch: [] })
const matrix = useApiQuery(
  signal => Promise.all([accessApi.roles(signal), accessApi.permissions(signal)]).then(([roles, groups]) => ({ roles, groups })),
  { watch: [] },
)
watch(() => matrix.data.value, (value) => { if (value) access.init(value.roles) }, { immediate: true })

const roleName = (id: UserDto['roleId']) => {
  const role = matrix.data.value?.roles.find(r => r.id === id)
  return role ? text(role.name) : id
}
const initials = (name: string) => name.split(/\s+/).slice(0, 2).map(w => w[0]).join('')
const STATUS_DOT: Record<UserDto['status'], string> = { active: 'bg-success', invited: 'bg-mustard', disabled: 'bg-sand' }
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('pages.users.title')" :description="t('pages.users.description')" />

    <!-- Users -->
    <Card class="gap-4 py-4">
      <CardHeader class="px-4">
        <CardTitle>{{ t('users.list.title') }}</CardTitle>
        <CardDescription v-if="users.data.value">{{ t('users.list.count', { n: number(users.data.value.length) }) }}</CardDescription>
      </CardHeader>
      <CardContent class="px-4" :aria-busy="users.pending.value">
        <ErrorState v-if="users.error.value" :error="users.error.value" @retry="users.refresh" />
        <div v-else-if="!users.data.value" class="space-y-2" aria-hidden="true">
          <Skeleton v-for="i in 5" :key="i" class="h-10 w-full" />
        </div>
        <EmptyState v-else-if="!users.data.value.length" :title="t('users.list.empty')" />
        <div v-else class="overflow-x-auto">
          <Table :aria-label="t('users.list.title')">
            <TableHeader>
              <TableRow class="hover:bg-transparent">
                <TableHead>{{ t('users.columns.name') }}</TableHead>
                <TableHead>{{ t('users.columns.role') }}</TableHead>
                <TableHead>{{ t('users.columns.status') }}</TableHead>
                <TableHead>{{ t('users.columns.lastActive') }}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-for="user in users.data.value" :key="user.id">
                <TableCell>
                  <div class="flex items-center gap-3">
                    <Avatar class="size-8">
                      <AvatarImage v-if="user.avatarUrl" :src="user.avatarUrl" alt="" />
                      <AvatarFallback class="text-xs">{{ initials(user.name) }}</AvatarFallback>
                    </Avatar>
                    <div>
                      <p class="font-medium">{{ user.name }}</p>
                      <p class="text-xs text-muted-foreground" dir="ltr">{{ user.email }}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>{{ roleName(user.roleId) }}</TableCell>
                <TableCell>
                  <Badge variant="outline" class="gap-1.5 font-normal">
                    <span class="size-2 rounded-full" :class="STATUS_DOT[user.status]" aria-hidden="true" />
                    {{ t(`users.status.${user.status}`) }}
                  </Badge>
                </TableCell>
                <TableCell class="text-muted-foreground">{{ relative(user.lastActiveAt) }}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>

    <!-- Roles & permissions -->
    <Card>
      <CardHeader>
        <CardTitle>{{ t('users.matrix.title') }}</CardTitle>
        <CardDescription>{{ t('users.matrix.description') }}</CardDescription>
        <CardAction>
          <Button v-if="can('users.manage')" variant="outline" size="sm" :disabled="!access.changeCount" @click="access.reset()">
            <RotateCcw data-icon="inline-start" aria-hidden="true" />
            {{ t('users.matrix.reset') }}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent class="space-y-4" :aria-busy="matrix.pending.value">
        <div role="note" class="flex items-start gap-3 rounded-lg border border-mustard/60 bg-mustard/10 p-3 text-sm">
          <Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>
            {{ can('users.manage') ? t('users.matrix.localNote') : t('users.matrix.readOnly') }}
            <span v-if="access.changeCount" class="font-medium">{{ t('users.matrix.changes', { n: number(access.changeCount) }) }}</span>
          </p>
        </div>
        <ErrorState v-if="matrix.error.value" :error="matrix.error.value" @retry="matrix.refresh" />
        <div v-else-if="!matrix.data.value" class="space-y-2" aria-hidden="true">
          <Skeleton v-for="i in 8" :key="i" class="h-9 w-full" />
        </div>
        <PermissionMatrix v-else :groups="matrix.data.value.groups" :roles="matrix.data.value.roles" :editable="can('users.manage')" />
      </CardContent>
    </Card>
  </div>
</template>
