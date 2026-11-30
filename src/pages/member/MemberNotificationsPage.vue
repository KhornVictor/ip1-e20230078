<script setup lang="ts">
import { ref } from 'vue'
import { Bell, Check, Plus, Trash2 } from 'lucide-vue-next'
import AppButton from '@/components/ui/button/AppButton.vue'
import { useNotification } from '@/composables/useNotification'
import { accountRequests, type ChefNotificationItem } from '@/requests/account.requests'

const { notifyClientError, notifySuccess } = useNotification()

const newTitle = ref('')
const newMessage = ref('')
const newCategory = ref<ChefNotificationItem['category']>('REMINDER')

function createItem() {
  if (!newTitle.value.trim() || !newMessage.value.trim()) {
    notifyClientError('Please fill in both title and notification note.')
    return
  }
  accountRequests.createNotification(
    newTitle.value.trim(),
    newMessage.value.trim(),
    newCategory.value,
  )
  newTitle.value = ''
  newMessage.value = ''
  notifySuccess('Notification added.')
}
</script>

<template>
  <section class="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-5">
    <div class="flex items-center gap-2">
      <Bell class="w-5 h-5 text-primary" />
      <div>
        <h1 class="text-xl font-bold text-foreground">Member Notifications</h1>
        <p class="text-xs text-muted-foreground">Create prep reminders, track moderation updates, mark read, or remove notifications.</p>
      </div>
    </div>

    <form @submit.prevent="createItem" class="rounded-2xl border border-border bg-card p-5 space-y-3 text-xs">
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <input v-model="newTitle" type="text" placeholder="Reminder title..." class="sm:col-span-2 px-3 py-2 rounded-lg border border-input bg-background" />
        <select v-model="newCategory" class="px-3 py-2 rounded-lg border border-input bg-background">
          <option value="REMINDER">Prep Reminder</option>
          <option value="REVIEW">Review Note</option>
          <option value="SYSTEM">System</option>
        </select>
      </div>
      <div class="flex flex-col sm:flex-row gap-2">
        <input v-model="newMessage" type="text" placeholder="Notification message..." class="flex-1 px-3 py-2 rounded-lg border border-input bg-background" />
        <AppButton type="submit" size="sm" variant="primary">
          <Plus class="w-3.5 h-3.5" />
          <span>Add Reminder</span>
        </AppButton>
      </div>
    </form>

    <div class="space-y-2.5">
      <div
        v-for="item in accountRequests.notifications.value"
        :key="item.id"
        :class="item.read ? 'opacity-65 bg-muted/20' : 'bg-card'"
        class="rounded-xl border border-border p-4 flex items-start justify-between gap-3"
      >
        <div class="space-y-1 text-xs">
          <div class="flex items-center gap-2">
            <span class="px-2 py-0.5 rounded bg-secondary text-secondary-foreground text-[10px] font-bold">
              {{ item.category }}
            </span>
            <p class="font-bold text-foreground">{{ item.title }}</p>
          </div>
          <p class="text-muted-foreground">{{ item.message }}</p>
        </div>

        <div class="flex items-center gap-1.5 shrink-0">
          <AppButton size="sm" variant="outline" @click="accountRequests.toggleNotificationRead(item.id)">
            <Check class="w-3.5 h-3.5" />
            <span>{{ item.read ? 'Unread' : 'Mark Read' }}</span>
          </AppButton>
          <AppButton size="sm" variant="danger" @click="accountRequests.deleteNotification(item.id)">
            <Trash2 class="w-3.5 h-3.5" />
          </AppButton>
        </div>
      </div>
    </div>
  </section>
</template>
