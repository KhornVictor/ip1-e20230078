<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Activity, RefreshCw, Terminal as TerminalIcon } from 'lucide-vue-next'
import { apiAuditLogs } from '@/api/api'
import AppButton from '@/components/ui/button/AppButton.vue'
import { useNotification } from '@/composables/useNotification'
import { adminRequests } from '@/requests/admin.requests'
import { extractApiErrorMessage } from '@/services/unwrap'

const { notifyClientError, notifySuccess } = useNotification()

const healthStatus = ref<string>('Checking...')
const healthTimestamp = ref<string>('')
const checking = ref(false)

async function runHealthProbe() {
  checking.value = true
  try {
    const res = await adminRequests.pingHealth()
    healthStatus.value = res.status.toUpperCase()
    healthTimestamp.value = res.timestamp
    notifySuccess(`Backend health check: ${healthStatus.value}`)
  } catch (error) {
    healthStatus.value = 'OFFLINE'
    notifyClientError(extractApiErrorMessage(error, 'Failed to reach /health'))
  } finally {
    checking.value = false
  }
}

onMounted(() => {
  void runHealthProbe()
})
</script>

<template>
  <section class="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5">
    <div class="rounded-2xl border border-border bg-card p-5 flex flex-wrap items-center justify-between gap-4">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center">
          <TerminalIcon class="w-5 h-5 text-primary" />
        </div>
        <div>
          <h1 class="text-lg sm:text-xl font-bold text-foreground">Admin API Terminal & Health</h1>
          <p class="text-xs text-muted-foreground">Live client request log & backend `/health` probe.</p>
        </div>
      </div>

      <div class="flex items-center gap-3">
        <span class="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-muted border border-border">
          <Activity class="w-3.5 h-3.5 text-primary" />
          <span>API Health: {{ healthStatus }}</span>
        </span>
        <AppButton size="sm" variant="primary" :disabled="checking" @click="runHealthProbe">
          <RefreshCw class="w-3.5 h-3.5" />
          <span>Ping /health</span>
        </AppButton>
      </div>
    </div>

    <div class="rounded-2xl border border-border bg-zinc-950 text-zinc-100 p-4 font-mono text-xs space-y-2">
      <div class="flex items-center justify-between border-b border-zinc-800 pb-2 text-zinc-400">
        <span>cookshare-api-inspector (last {{ apiAuditLogs.length }} requests)</span>
        <span v-if="healthTimestamp">Last /health: {{ healthTimestamp }}</span>
      </div>

      <p v-if="!apiAuditLogs.length" class="text-zinc-500 py-4 text-center">
        No API calls captured in this session yet. Navigate across Explore or Admin tables to inspect live traces.
      </p>

      <div v-else class="max-h-96 overflow-y-auto space-y-1.5">
        <div
          v-for="entry in apiAuditLogs"
          :key="entry.id"
          class="flex flex-wrap items-center gap-3 py-1 border-b border-zinc-900"
        >
          <span class="text-zinc-500">{{ entry.timestamp.slice(11, 19) }}</span>
          <span class="text-sky-400 font-bold w-14">{{ entry.method }}</span>
          <span
            :class="entry.ok ? 'text-emerald-400' : 'text-rose-400'"
            class="font-bold w-10"
          >
            {{ entry.status }}
          </span>
          <span class="flex-1 text-zinc-200 truncate">{{ entry.url }}</span>
          <span v-if="entry.durationMs !== undefined" class="text-zinc-500">{{ entry.durationMs }}ms</span>
        </div>
      </div>
    </div>
  </section>
</template>
