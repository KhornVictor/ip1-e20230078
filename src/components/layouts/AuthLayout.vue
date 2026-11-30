<script setup lang="ts">
import NotificationCard from '@/components/ui/card/NotificationCard.vue'
import { useNotification } from '@/composables/useNotification'

const { notification, dismiss } = useNotification()
</script>

<template>
  <div class="min-h-screen w-full bg-background text-foreground relative">
    <div class="fixed top-6 left-1/2 -translate-x-1/2 z-50 px-4 w-full max-w-md pointer-events-none flex justify-center">
      <div class="pointer-events-auto w-full">
        <NotificationCard
          :visible="notification.visible"
          :type="notification.type"
          :title="notification.title"
          :message="notification.message"
          @close="dismiss"
        />
      </div>
    </div>

    <router-view />
  </div>
</template>
