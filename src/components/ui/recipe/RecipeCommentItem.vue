<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ChevronDown, ChevronUp, CornerDownRight, Trash2 } from 'lucide-vue-next'
import type { ViewerRole } from '@/api/types'
import UserAvatar from '@/components/ui/avatar/UserAvatar.vue'
import AppButton from '../button/AppButton.vue'

export interface RecipeDetailReview {
  id: string
  userId?: string
  parentId?: string | null
  rating: number | null
  comment: string | null
  reviewerName: string
  reviewerAvatar?: string | null
  createdAt: string
  replies?: RecipeDetailReview[]
}

defineOptions({
  name: 'RecipeCommentItem',
})

const props = withDefaults(
  defineProps<{
    comment: RecipeDetailReview
    role: ViewerRole
    currentUserId?: string | null
    recipeAuthorId?: string
    activeReplyId?: string | null
    actionBusy?: boolean
    depth?: number
  }>(),
  {
    currentUserId: null,
    recipeAuthorId: '',
    activeReplyId: null,
    actionBusy: false,
    depth: 0,
  },
)

const emit = defineEmits<{
  (e: 'startReply', commentId: string): void
  (e: 'cancelReply'): void
  (e: 'submitReply', payload: { parentId: string; comment: string }): void
  (e: 'deleteReview', reviewId: string): void
}>()

const replyText = ref('')
const replyError = ref('')
const showReplies = ref(true)

const isReplyingHere = computed(() => props.activeReplyId === props.comment.id)
const replies = computed(() => props.comment.replies ?? [])
const canDelete = computed(
  () =>
    props.role === 'ADMIN' ||
    Boolean(props.currentUserId && props.comment.userId === props.currentUserId),
)
const isRecipeAuthor = computed(
  () => Boolean(props.recipeAuthorId && props.comment.userId === props.recipeAuthorId),
)

watch(isReplyingHere, (open) => {
  if (!open) {
    replyText.value = ''
    replyError.value = ''
  }
})

function handleReplySubmit() {
  if (!replyText.value.trim()) {
    replyError.value = 'Please enter a reply before submitting.'
    return
  }
  replyError.value = ''
  emit('submitReply', {
    parentId: props.comment.id,
    comment: replyText.value.trim(),
  })
  replyText.value = ''
}
</script>

<template>
  <div class="space-y-2.5">
    <div
      class="flex items-start justify-between gap-3 px-3.5 py-3 transition-all duration-200 hover:border-primary/35 hover:bg-muted/55"
    >
      <div class="flex items-start gap-3 min-w-0 flex-1">
        <UserAvatar
          :src="comment.reviewerAvatar"
          :name="comment.reviewerName"
          size="sm"
          variant="matcha"
          class="mt-0.5"
        />
        <div class="space-y-1.5 min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2 text-xs">
            <span class="font-bold text-foreground">{{ comment.reviewerName }}</span>
            <span
              v-if="isRecipeAuthor"
              class="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-secondary text-secondary-foreground"
            >
              Chef
            </span>
            <span
              v-if="typeof comment.rating === 'number' && comment.rating > 0"
              class="text-amber-500 font-semibold"
            >
              {{ '★'.repeat(comment.rating) }}
            </span>
            <span class="text-muted-foreground">
              {{ String(comment.createdAt ?? '').slice(0, 10) }}
            </span>
          </div>

          <p v-if="comment.comment" class="text-xs text-foreground leading-relaxed whitespace-pre-line wrap-break-word">
            {{ comment.comment }}
          </p>

          <div class="flex flex-wrap items-center gap-3 pt-0.5">
            <button
              v-if="role !== 'PUBLIC'"
              type="button"
              :disabled="actionBusy"
              @click="isReplyingHere ? emit('cancelReply') : emit('startReply', comment.id)"
              class="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline cursor-pointer disabled:opacity-50"
            >
              <CornerDownRight class="w-3 h-3" />
              <span>{{ isReplyingHere ? 'Cancel' : 'Reply' }}</span>
            </button>

            <button
              v-if="replies.length > 0"
              type="button"
              @click="showReplies = !showReplies"
              class="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <component :is="showReplies ? ChevronUp : ChevronDown" class="w-3 h-3" />
              <span>
                {{ showReplies ? 'Hide' : 'Show' }} {{ replies.length }}
                {{ replies.length === 1 ? 'reply' : 'replies' }}
              </span>
            </button>
          </div>

          <form
            v-if="isReplyingHere"
            @submit.prevent="handleReplySubmit"
            class="mt-2 pt-2 border-t border-border/60 space-y-2"
          >
            <textarea
              v-model="replyText"
              rows="2"
              :placeholder="`Reply to ${comment.reviewerName}...`"
              class="w-full px-3 py-2 text-xs rounded-lg border border-input bg-background text-foreground focus:outline-none focus:border-primary"
            />
            <p v-if="replyError" class="text-xs text-destructive">{{ replyError }}</p>
            <div class="flex items-center gap-2 justify-end">
              <AppButton size="sm" variant="ghost" @click="emit('cancelReply')">Cancel</AppButton>
              <AppButton size="sm" variant="primary" type="submit" :disabled="actionBusy">
                Post Reply
              </AppButton>
            </div>
          </form>
        </div>
      </div>

      <button
        v-if="canDelete"
        type="button"
        :disabled="actionBusy"
        @click="emit('deleteReview', comment.id)"
        aria-label="Delete comment"
        class="text-muted-foreground hover:text-destructive cursor-pointer p-1 transition-all duration-150 hover:scale-110 active:scale-95 disabled:opacity-50"
      >
        <Trash2 class="w-4 h-4" />
      </button>
    </div>

    <div
      v-if="showReplies && replies.length > 0"
      :class="depth < 3 ? 'ml-4 sm:ml-7 pl-3 sm:pl-4 border-l-2 border-border/70' : ''"
      class="space-y-2.5"
    >
      <RecipeCommentItem
        v-for="child in replies"
        :key="child.id"
        :comment="child"
        :role="role"
        :current-user-id="currentUserId"
        :recipe-author-id="recipeAuthorId"
        :active-reply-id="activeReplyId"
        :action-busy="actionBusy"
        :depth="depth + 1"
        @start-reply="emit('startReply', $event)"
        @cancel-reply="emit('cancelReply')"
        @submit-reply="emit('submitReply', $event)"
        @delete-review="emit('deleteReview', $event)"
      />
    </div>
  </div>
</template>
