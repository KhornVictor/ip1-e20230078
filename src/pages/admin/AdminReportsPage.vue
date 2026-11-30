<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import type { AdminModerationReport, PaginationMeta, ReportStatus } from '@/api/types'
import AppButton from '@/components/ui/button/AppButton.vue'
import DataTable, { type TableColumn } from '@/components/ui/table/DataTable.vue'
import { useNotification } from '@/composables/useNotification'
import { adminRequests } from '@/requests/admin.requests'
import { extractApiErrorMessage } from '@/services/unwrap'

const router = useRouter()
const { notifyClientError, notifyInfo, notifySuccess } = useNotification()

const reports = ref<AdminModerationReport[]>([])
const statusFilter = ref<'' | ReportStatus>('')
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
  { key: 'recipe', label: 'Recipe' },
  { key: 'reporter', label: 'Reporter' },
  { key: 'reason', label: 'Reason' },
  { key: 'status', label: 'Status' },
  { key: 'action', label: 'Moderation Action' },
]

async function loadReports(force = false) {
  try {
    const res = await adminRequests.listReports(
      { status: statusFilter.value || undefined, page: page.value, limit: 12 },
      force,
    )
    reports.value = res.items
    meta.value = res.meta
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error, 'Failed to load reports.'))
  }
}

async function moderate(id: string, action: 'HIDE_RECIPE' | 'DISMISS') {
  try {
    await adminRequests.moderateReport(id, action)
    if (action === 'HIDE_RECIPE') {
      notifySuccess('Report resolved and target recipe hidden from public catalog.')
    } else {
      notifyInfo('Report dismissed.')
    }
    await loadReports(true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  }
}

onMounted(() => {
  void loadReports()
})
</script>

<template>
  <section class="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-4">
    <div class="flex items-center gap-2 text-xs">
      <span class="font-semibold text-muted-foreground">Status:</span>
      <select
        v-model="statusFilter"
        @change="page = 1; loadReports(true)"
        class="px-2.5 py-1 rounded-lg border border-input bg-card"
      >
        <option value="">All Reports</option>
        <option value="PENDING">PENDING</option>
        <option value="RESOLVED">RESOLVED</option>
        <option value="DISMISSED">DISMISSED</option>
      </select>
    </div>

    <DataTable
      title="Moderation Report Queue (/api/v1/admin/moderation)"
      :columns="columns"
      :rows="reports as unknown as Record<string, unknown>[]"
    >
      <template #cell="{ row, colKey }">
        <template v-if="colKey === 'recipe'">
          <button
            type="button"
            @click="router.push(`/recipes/${String(row.recipeId)}`)"
            class="text-left font-semibold text-primary hover:underline cursor-pointer"
          >
            {{ (row.recipe as { title?: string } | null)?.title ?? row.recipeId }}
          </button>
        </template>
        <template v-else-if="colKey === 'reporter'">
          {{ (row.reporter as { name?: string } | null)?.name ?? row.reporterId }}
        </template>
        <template v-else-if="colKey === 'action'">
          <div class="flex items-center gap-2 flex-wrap">
            <AppButton
              v-if="row.status === 'PENDING'"
              size="sm"
              variant="danger"
              @click="moderate(String(row.id), 'HIDE_RECIPE')"
            >
              Hide Recipe
            </AppButton>
            <AppButton
              v-if="row.status === 'PENDING'"
              size="sm"
              variant="outline"
              @click="moderate(String(row.id), 'DISMISS')"
            >
              Dismiss
            </AppButton>
            <span v-else class="text-xs text-muted-foreground">Completed</span>
          </div>
        </template>
        <template v-else>
          {{ row[colKey] }}
        </template>
      </template>
    </DataTable>

    <div v-if="meta.totalPages > 1" class="flex items-center justify-center gap-2">
      <AppButton size="sm" :disabled="!meta.hasPrev" @click="page--; loadReports()">Prev</AppButton>
      <span class="text-xs text-muted-foreground">Page {{ meta.page }} / {{ meta.totalPages }}</span>
      <AppButton size="sm" :disabled="!meta.hasNext" @click="page++; loadReports()">Next</AppButton>
    </div>
  </section>
</template>
