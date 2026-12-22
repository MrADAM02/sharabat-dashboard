<script setup lang="ts">
// Permission groups × roles. Checkboxes edit the local draft in the access store; changed cells are
// marked so it's clear what differs from the built-in map.
import type { PermissionGroupDto, RoleDto } from '#shared/types/dto/access'

/** editable: the session has users.manage; otherwise the matrix is read-only. */
defineProps<{ groups: PermissionGroupDto[], roles: RoleDto[], editable: boolean }>()
const { t } = useI18n()
const { text } = useLookups()
const access = useAccessStore()
</script>

<template>
  <div class="overflow-x-auto">
    <table class="w-full text-sm" :aria-label="t('users.matrix.title')">
      <thead>
        <tr class="border-b">
          <th scope="col" class="px-2 py-2 text-start font-medium">{{ t('users.matrix.permission') }}</th>
          <th v-for="role in roles" :key="role.id" scope="col" class="min-w-24 px-2 py-2 text-center font-medium">
            {{ text(role.name) }}
          </th>
        </tr>
      </thead>
      <tbody v-for="group in groups" :key="group.key">
        <tr>
          <th :colspan="roles.length + 1" scope="colgroup" class="bg-muted/60 px-2 py-1.5 text-start text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {{ text(group.name) }}
          </th>
        </tr>
        <tr v-for="perm in group.permissions" :key="perm.key" class="border-b last:border-b-0">
          <th scope="row" class="px-2 py-2 text-start font-normal">
            <p class="font-medium">{{ text(perm.name) }}</p>
            <p class="text-xs text-muted-foreground">{{ text(perm.description) }}</p>
          </th>
          <td v-for="role in roles" :key="role.id" class="px-2 py-2 text-center" :class="access.changed(role.id, perm.key) ? 'bg-mustard/20' : ''">
            <input
              type="checkbox"
              class="size-4 accent-primary enabled:cursor-pointer"
              :disabled="!editable"
              :checked="access.has(role.id, perm.key)"
              :aria-label="t('users.matrix.cell', { role: text(role.name), permission: text(perm.name) })"
              @change="access.toggle(role.id, perm.key)"
            >
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
