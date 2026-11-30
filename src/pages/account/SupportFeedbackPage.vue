<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { HelpCircle, MessageSquare } from 'lucide-vue-next'
import AppButton from '@/components/ui/button/AppButton.vue'
import { useNotification } from '@/composables/useNotification'
import { accountRequests } from '@/requests/account.requests'

const route = useRoute()
const { notifyClientError, notifySuccess } = useNotification()

const isSupportTab = computed(() => route.path.endsWith('/support'))
const subject = ref('')
const category = ref('Bug Report')
const message = ref('')

const faqs = [
  {
    q: 'Why can guests only view a limited preview of recipes and no comments?',
    a: 'Per the 4-Role access flowchart, Public (unauthenticated) users browse a limited preview without reviews. Registering a free USER account unlocks all 220+ recipes, comments, ratings, bookmarks, and chef follows.',
  },
  {
    q: 'How do I become a Member so I can publish my own recipes?',
    a: 'All new registrations start with the USER role. An Admin can promote your account to MEMBER via the Admin User Table (/admin/users).',
  },
  {
    q: 'How does CookShare keep my login secure without localStorage?',
    a: 'Access JWTs live for 15 minutes strictly inside Pinia RAM, while the 7-day refresh token is stored hashed in PostgreSQL and sent only via an HttpOnly, SameSite=Strict cookie.',
  },
]

function submitForm() {
  if (!subject.value.trim() || !message.value.trim()) {
    notifyClientError('Please enter both a subject and message.')
    return
  }
  accountRequests.submitFeedback(subject.value.trim(), category.value, message.value.trim())
  subject.value = ''
  message.value = ''
  notifySuccess('Feedback logged in system queue.')
}
</script>

<template>
  <div class="space-y-5">
    <div v-if="isSupportTab" class="rounded-2xl border border-border bg-card p-6 space-y-4">
      <div class="flex items-center gap-2">
        <HelpCircle class="w-5 h-5 text-primary" />
        <h1 class="text-lg sm:text-xl font-bold text-foreground">Help & Support</h1>
      </div>

      <div class="space-y-3">
        <div
          v-for="item in faqs"
          :key="item.q"
          class="p-4 rounded-xl border border-border bg-muted/30 space-y-1 text-xs"
        >
          <p class="font-bold text-foreground">{{ item.q }}</p>
          <p class="text-muted-foreground leading-relaxed">{{ item.a }}</p>
        </div>
      </div>
    </div>

    <div v-else class="rounded-2xl border border-border bg-card p-6 space-y-5">
      <div class="flex items-center gap-2">
        <MessageSquare class="w-5 h-5 text-primary" />
        <div>
          <h1 class="text-lg sm:text-xl font-bold text-foreground">Report & System Feedback</h1>
          <p class="text-xs text-muted-foreground">Share platform issues, recipe feedback, or moderation suggestions.</p>
        </div>
      </div>

      <form @submit.prevent="submitForm" class="space-y-3 max-w-lg text-xs">
        <div>
          <label class="block font-semibold mb-1">Category</label>
          <select v-model="category" class="w-full px-3 py-2 rounded-lg border border-input bg-background">
            <option value="Bug Report">Bug Report</option>
            <option value="Recipe Guideline">Recipe Guideline</option>
            <option value="Feature Request">Feature Request</option>
          </select>
        </div>
        <div>
          <label class="block font-semibold mb-1">Subject</label>
          <input v-model="subject" type="text" placeholder="Short summary..." class="w-full px-3 py-2 rounded-lg border border-input bg-background" />
        </div>
        <div>
          <label class="block font-semibold mb-1">Details</label>
          <textarea v-model="message" rows="3" placeholder="Describe the issue or idea..." class="w-full px-3 py-2 rounded-lg border border-input bg-background" />
        </div>
        <AppButton type="submit" size="sm" variant="primary">Submit Feedback</AppButton>
      </form>

      <div class="space-y-2 pt-3 border-t border-border">
        <h2 class="text-xs font-bold uppercase tracking-wider text-muted-foreground">Recent Entries</h2>
        <div
          v-for="entry in accountRequests.feedbackHistory.value"
          :key="entry.id"
          class="p-3 rounded-lg border border-border bg-muted/30 text-xs flex items-start justify-between gap-2"
        >
          <div>
            <p class="font-bold text-foreground">[{{ entry.category }}] {{ entry.subject }}</p>
            <p class="text-muted-foreground mt-0.5">{{ entry.message }}</p>
          </div>
          <span class="px-2 py-0.5 rounded bg-secondary text-secondary-foreground text-[10px] font-semibold shrink-0">
            {{ entry.status }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
