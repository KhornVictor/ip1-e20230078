<script setup lang="ts">
import { onMounted, ref } from 'vue'
import AppButton from '@/components/ui/button/AppButton.vue'
import { useNotification } from '@/composables/useNotification'
import { accountRequests } from '@/requests/account.requests'
import { extractApiErrorMessage } from '@/services/unwrap'

const { notifyClientError, notifySuccess } = useNotification()

const loading = ref(true)
const saving = ref(false)
const name = ref('')
const email = ref('')
const role = ref('')
const joinedAt = ref('')

async function loadInfo(force = false) {
  loading.value = true
  try {
    const profile = await accountRequests.loadProfile(force)
    name.value = profile.name
    email.value = profile.email
    role.value = profile.role
    joinedAt.value = profile.createdAt?.slice(0, 10) ?? ''
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error, 'Could not load profile.'))
  } finally {
    loading.value = false
  }
}

async function handleSave() {
  if (!name.value.trim()) {
    notifyClientError('Display name cannot be empty.')
    return
  }
  saving.value = true
  try {
    const updated = await accountRequests.updateDisplayName(name.value.trim())
    name.value = updated.name
    notifySuccess('Profile name updated in PostgreSQL.')
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  void loadInfo()
})
</script>

<template>
  <div class="rounded-2xl border border-border bg-card p-6 space-y-5">
    <div>
      <h1 class="text-lg sm:text-xl font-bold text-foreground">Personal Information</h1>
      <p class="text-xs text-muted-foreground">Synced directly via `GET / PATCH /api/v1/user/me`.</p>
    </div>

    <div v-if="loading" class="h-36 rounded-xl bg-muted animate-pulse" />

    <form v-else @submit.prevent="handleSave" class="space-y-4 max-w-md text-sm">
      <div>
        <label class="block text-xs font-semibold mb-1">Display Name</label>
        <input v-model="name" type="text" class="w-full px-3 py-2 text-xs rounded-lg border border-input bg-background" />
      </div>

      <div>
        <label class="block text-xs font-semibold mb-1">Email Address</label>
        <input :value="email" disabled type="email" class="w-full px-3 py-2 text-xs rounded-lg border border-input bg-muted text-muted-foreground" />
      </div>

      <div class="grid grid-cols-2 gap-3 text-xs">
        <div class="p-3 rounded-lg bg-muted/50 border border-border">
          <p class="text-muted-foreground">Role</p>
          <p class="font-bold text-foreground mt-0.5">{{ role }}</p>
        </div>
        <div class="p-3 rounded-lg bg-muted/50 border border-border">
          <p class="text-muted-foreground">Member Since</p>
          <p class="font-bold text-foreground mt-0.5">{{ joinedAt || '—' }}</p>
        </div>
      </div>

      <AppButton type="submit" variant="primary" size="sm" :disabled="saving">
        {{ saving ? 'Saving...' : 'Save Changes' }}
      </AppButton>
    </form>
  </div>
</template>
