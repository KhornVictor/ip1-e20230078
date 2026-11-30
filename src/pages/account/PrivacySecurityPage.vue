<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { KeyRound, LogOut, RefreshCw, ShieldCheck } from 'lucide-vue-next'
import type { AuthUser } from '@/api/types'
import AppButton from '@/components/ui/button/AppButton.vue'
import { useNotification } from '@/composables/useNotification'
import { useAuthSession } from '@/hooks/useAuthSession'
import { accountRequests } from '@/requests/account.requests'
import { extractApiErrorMessage } from '@/services/unwrap'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const authStore = useAuthStore()
const { logoutSession } = useAuthSession()
const { notifyClientError, notifySuccess } = useNotification()

const jwtClaims = ref<AuthUser | null>(null)
const rotating = ref(false)

async function fetchClaims() {
  try {
    jwtClaims.value = await accountRequests.readStatelessJwtSession()
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  }
}

async function handleRotate() {
  rotating.value = true
  try {
    await accountRequests.rotateSessionTokens()
    await fetchClaims()
    notifySuccess('Rotated HttpOnly refresh_token cookie and minted a new 15m JWT in memory.')
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  } finally {
    rotating.value = false
  }
}

async function handleLogout() {
  await logoutSession()
  void router.replace('/login')
}

onMounted(() => {
  void fetchClaims()
})
</script>

<template>
  <div class="rounded-2xl border border-border bg-card p-6 space-y-5">
    <div class="flex items-start justify-between gap-4">
      <div>
        <h1 class="text-lg sm:text-xl font-bold text-foreground flex items-center gap-2">
          <ShieldCheck class="w-5 h-5 text-primary" />
          <span>Privacy & Hybrid Auth Security</span>
        </h1>
        <p class="text-xs text-muted-foreground">
          Short-lived 15-minute JWT kept strictly in Pinia RAM + 7-day HttpOnly SameSite=Strict refresh cookie rotated on PostgreSQL.
        </p>
      </div>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
      <div class="p-4 rounded-xl border border-border bg-muted/40 space-y-1">
        <p class="font-semibold text-muted-foreground flex items-center gap-1.5">
          <KeyRound class="w-3.5 h-3.5 text-primary" /> Pinia Memory Storage
        </p>
        <p class="font-mono text-[11px] text-foreground break-all">
          {{ authStore.accessToken ? `${authStore.accessToken.slice(0, 32)}...` : 'None' }}
        </p>
        <p class="text-[11px] text-muted-foreground">Zero tokens written to localStorage.</p>
      </div>

      <div class="p-4 rounded-xl border border-border bg-muted/40 space-y-1">
        <p class="font-semibold text-muted-foreground">Stateless `/api/v1/auth/me` JWT Claims</p>
        <p class="text-foreground"><strong>ID:</strong> {{ jwtClaims?.id ?? 'Loading...' }}</p>
        <p class="text-foreground"><strong>Email:</strong> {{ jwtClaims?.email ?? '—' }}</p>
        <p class="text-foreground"><strong>Role:</strong> {{ jwtClaims?.role ?? '—' }}</p>
      </div>
    </div>

    <div class="flex flex-wrap gap-2 pt-2 border-t border-border">
      <AppButton size="sm" variant="primary" :disabled="rotating" @click="handleRotate">
        <RefreshCw class="w-3.5 h-3.5" />
        <span>{{ rotating ? 'Rotating...' : 'Rotate Refresh Token Cookie' }}</span>
      </AppButton>
      <AppButton size="sm" variant="danger" @click="handleLogout">
        <LogOut class="w-3.5 h-3.5" />
        <span>Revoke Session & Logout</span>
      </AppButton>
    </div>
  </div>
</template>
