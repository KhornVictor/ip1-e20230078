<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
import UserAvatar from '@/components/ui/avatar/UserAvatar.vue'
import { onMounted, ref } from 'vue'
import AppButton from '@/components/ui/button/AppButton.vue'
import { useNotification } from '@/composables/useNotification'
import { accountRequests } from '@/requests/account.requests'
import { extractApiErrorMessage } from '@/services/unwrap'

const { notifyClientError, notifySuccess } = useNotification()

const MAX_AVATAR_BYTES = 5 * 1024 * 1024
const ALLOWED_AVATAR_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])

const loading = ref(true)
const saving = ref(false)
const name = ref('')
const email = ref('')
const role = ref('')
const joinedAt = ref('')
const avatarUrl = ref<string | null>(null)
const avatarPreviewUrl = ref<string | null>(null)
const avatarUploading = ref(false)
const avatarRemoving = ref(false)
const avatarError = ref<string | null>(null)
const avatarMessage = ref<string | null>(null)
const avatarInputRef = ref<HTMLInputElement | null>(null)

function extractErrorMessage(err: unknown, fallback: string): string {
  const apiMessage = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data
    ?.message
  if (Array.isArray(apiMessage) && apiMessage.length > 0) return String(apiMessage[0])
  if (typeof apiMessage === 'string' && apiMessage.trim()) return apiMessage
  if (err instanceof Error && err.message.trim()) return err.message
  return fallback
}

function revokeAvatarPreview() {
  if (
    avatarPreviewUrl.value &&
    avatarPreviewUrl.value.startsWith('blob:') &&
    typeof URL.revokeObjectURL === 'function'
  ) {
    URL.revokeObjectURL(avatarPreviewUrl.value)
  }
  avatarPreviewUrl.value = null
}

function triggerAvatarPicker() {
  avatarError.value = null
  avatarMessage.value = null
  avatarInputRef.value?.click()
}

async function handleAvatarChange(event: Event) {
  const input = event.target as HTMLInputElement | null
  const file = input?.files?.[0]
  if (input) input.value = ''
  if (!file) return

  avatarError.value = null
  avatarMessage.value = null

  if (file.type && !ALLOWED_AVATAR_TYPES.has(file.type)) {
    avatarError.value = 'Please choose a JPG, PNG, WEBP, or GIF image.'
    return
  }
  if (file.size > MAX_AVATAR_BYTES) {
    avatarError.value = 'Avatar image must be 5 MB or smaller.'
    return
  }

  revokeAvatarPreview()
  try {
    if (typeof URL.createObjectURL === 'function') {
      avatarPreviewUrl.value = URL.createObjectURL(file)
    }
  } catch {
    avatarPreviewUrl.value = null
  }

  avatarUploading.value = true
  try {
    const result = await accountRequests.uploadAvatar(file)
    avatarUrl.value = result.user?.avatarUrl ?? result.file?.url ?? null
    revokeAvatarPreview()
    avatarMessage.value = 'Profile photo updated.'
  } catch (err) {
    revokeAvatarPreview()
    avatarError.value = extractErrorMessage(err, 'Failed to upload profile photo.')
  } finally {
    avatarUploading.value = false
  }
}

async function handleRemoveAvatar() {
  avatarError.value = null
  avatarMessage.value = null
  avatarRemoving.value = true
  try {
    const updated = await accountRequests.removeAvatar()
    avatarUrl.value = updated.avatarUrl ?? null
    revokeAvatarPreview()
    avatarMessage.value = 'Profile photo removed.'
  } catch (err) {
    avatarError.value = extractErrorMessage(err, 'Failed to remove profile photo.')
  } finally {
    avatarRemoving.value = false
  }
}

onBeforeUnmount(revokeAvatarPreview)

async function loadInfo(force = false) {
  loading.value = true
  try {
    const profile = await accountRequests.loadProfile(force)
    name.value = profile.name
    email.value = profile.email
    role.value = profile.role
    avatarUrl.value = profile.avatarUrl ?? null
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
      <p class="text-xs text-muted-foreground">Synced via `/api/v1/user/me` and `/api/v1/file/user`.</p>
    </div>

    <div
      v-if="!loading"
      class="flex flex-wrap items-center gap-4 p-4 rounded-xl border border-border bg-muted/30"
    >
      <UserAvatar
        :src="avatarPreviewUrl || avatarUrl"
        :name="name || email"
        size="xl"
        shape="rounded"
        variant="matcha"
      />
      <div class="flex-1 min-w-[200px] space-y-2">
        <div class="space-y-0.5">
          <p class="text-sm font-semibold text-foreground">Profile Photo</p>
          <p class="text-xs text-muted-foreground">JPG, PNG, WEBP, or GIF up to 5 MB.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <input
            ref="avatarInputRef"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            aria-label="Upload profile avatar"
            class="hidden"
            @change="handleAvatarChange"
          />
          <button
            type="button"
            :disabled="avatarUploading || avatarRemoving"
            @click="triggerAvatarPicker"
            class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60 cursor-pointer transition-colors"
          >
            {{ avatarUploading ? 'Uploading...' : avatarUrl ? 'Change Photo' : 'Upload Photo' }}
          </button>
          <button
            v-if="avatarUrl || avatarPreviewUrl"
            type="button"
            :disabled="avatarUploading || avatarRemoving"
            @click="handleRemoveAvatar"
            class="px-3 py-1.5 rounded-lg text-xs font-semibold border border-border text-destructive hover:bg-destructive/10 disabled:opacity-60 cursor-pointer transition-colors"
          >
            {{ avatarRemoving ? 'Removing...' : 'Remove Photo' }}
          </button>
        </div>
        <p v-if="avatarError" class="text-xs text-destructive">{{ avatarError }}</p>
        <p v-else-if="avatarMessage" class="text-xs text-primary">{{ avatarMessage }}</p>
      </div>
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
