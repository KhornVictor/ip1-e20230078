<script setup lang="ts">
import UserAvatar from '@/components/ui/avatar/UserAvatar.vue'
import { onMounted, ref } from 'vue'
import type { AdminUserRecord, PaginationMeta, UserRole } from '@/api/types'
import AppButton from '@/components/ui/button/AppButton.vue'
import DataTable, { type TableColumn } from '@/components/ui/table/DataTable.vue'
import { useNotification } from '@/composables/useNotification'
import { adminRequests } from '@/requests/admin.requests'
import { extractApiErrorMessage } from '@/services/unwrap'

const { notifyClientError, notifySuccess } = useNotification()

const users = ref<AdminUserRecord[]>([])
const search = ref('')
const page = ref(1)
const meta = ref<PaginationMeta>({
  totalItems: 0,
  page: 1,
  limit: 12,
  totalPages: 1,
  hasPrev: false,
  hasNext: false,
})

const columns: TableColumn[] = [
  { key: 'name', label: 'Name' },
  { key: 'email', label: 'Email' },
  { key: 'role', label: 'Role' },
  { key: 'createdAt', label: 'Joined' },
]

async function loadUsers(force = false) {
  try {
    const res = await adminRequests.listUsers(
      { q: search.value.trim() || undefined, page: page.value, limit: 12 },
      force,
    )
    users.value = res.items
    meta.value = res.meta
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error, 'Failed to fetch users.'))
  }
}

async function handleRoleChange(userId: string, nextRole: UserRole) {
  try {
    await adminRequests.changeUserRole(userId, nextRole)
    notifySuccess(`Updated user role to ${nextRole}.`)
    await loadUsers(true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  }
}

onMounted(() => {
  void loadUsers()
})
</script>

<template>
  <section class="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-4">
    <form @submit.prevent="page = 1; loadUsers(true)" class="flex gap-2 max-w-sm">
      <input v-model="search" type="search" placeholder="Search users by name or email..." class="flex-1 px-3 py-1.5 text-xs rounded-lg border border-input bg-card" />
      <AppButton type="submit" size="sm" variant="primary">Search</AppButton>
    </form>

    <DataTable
      title="User Management (/api/v1/admin/users)"
      :columns="columns"
      :rows="users as unknown as Record<string, unknown>[]"
    >
      <template #cell="{ row, colKey }">
        <template v-if="colKey === 'name'">
          <div class="flex items-center gap-2.5 min-w-0">
            <UserAvatar
              :src="typeof row.avatarUrl === 'string' ? row.avatarUrl : null"
              :name="String(row.name ?? 'User')"
              size="sm"
            />
            <span class="font-medium text-foreground truncate">{{ row.name }}</span>
          </div>
        </template>
        <template v-else-if="colKey === 'role'">
          <select
            :value="String(row.role)"
            @change="handleRoleChange(String(row.id), ($event.target as HTMLSelectElement).value as UserRole)"
            class="px-2 py-1 text-xs rounded-lg border border-input bg-background cursor-pointer"
          >
            <option value="USER">USER</option>
            <option value="MEMBER">MEMBER</option>
            <option value="ADMIN">ADMIN</option>
          </select>
        </template>
        <template v-else-if="colKey === 'createdAt'">
          {{ String(row.createdAt ?? '').slice(0, 10) }}
        </template>
        <template v-else>
          {{ row[colKey] }}
        </template>
      </template>
    </DataTable>

    <div v-if="meta.totalPages > 1" class="flex items-center justify-center gap-2">
      <AppButton size="sm" :disabled="!meta.hasPrev" @click="page--; loadUsers()">Prev</AppButton>
      <span class="text-xs text-muted-foreground">Page {{ meta.page }} / {{ meta.totalPages }}</span>
      <AppButton size="sm" :disabled="!meta.hasNext" @click="page++; loadUsers()">Next</AppButton>
    </div>
  </section>
</template>
