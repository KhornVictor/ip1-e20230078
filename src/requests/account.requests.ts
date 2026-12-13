import { ref } from 'vue'
import { fetchWithCache, invalidateCache } from '@/hooks/useQueryCache'
import { authApiService } from '@/services/auth.service'
import { userApiService } from '@/services/user.service'
import { useAuthStore } from '@/stores/auth'

export interface ChefNotificationItem {
  id: string
  title: string
  message: string
  category: 'REVIEW' | 'SYSTEM' | 'MODERATION' | 'REMINDER'
  read: boolean
  createdAt: string
}

export interface FeedbackEntry {
  id: string
  subject: string
  category: string
  message: string
  status: 'Submitted' | 'Acknowledged'
  createdAt: string
}

const memberNotifications = ref<ChefNotificationItem[]>([
  {
    id: 'notif-1',
    title: 'Welcome to Member Studio',
    message: 'Your Member role lets you publish, edit, and manage homemade recipes directly with PostgreSQL.',
    category: 'SYSTEM',
    read: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'notif-2',
    title: 'Community Engagement Active',
    message: 'New reviews and bookmarks on your published dishes appear in your recipe detail insights.',
    category: 'REVIEW',
    read: false,
    createdAt: new Date().toISOString(),
  },
])

const feedbackHistory = ref<FeedbackEntry[]>([
  {
    id: 'fb-1',
    subject: 'Hybrid Auth Token Rotation',
    category: 'Security',
    message: '15m access JWT + 7d HttpOnly cookie rotation verified across Public, User, Member, and Admin routes.',
    status: 'Acknowledged',
    createdAt: new Date().toISOString(),
  },
])

function syncAuthStoreUser(nextUser: {
  name?: string
  avatarFileId?: string | null
  avatarUrl?: string | null
}) {
  const authStore = useAuthStore()
  if (authStore.user) {
    authStore.user = {
      ...authStore.user,
      ...(nextUser.name !== undefined ? { name: nextUser.name } : {}),
      ...(nextUser.avatarFileId !== undefined
        ? { avatarFileId: nextUser.avatarFileId }
        : {}),
      ...(nextUser.avatarUrl !== undefined ? { avatarUrl: nextUser.avatarUrl } : {}),
    }
  }
}

export const accountRequests = {
  async loadProfile(force = false) {
    const profile = await fetchWithCache(
      'account:profile',
      () => userApiService.getProfile(),
      { ttlMs: 30_000, force },
    )
    syncAuthStoreUser(profile)
    return profile
  },

  async updateDisplayName(name: string) {
    const updated = await userApiService.updateProfile(name)
    syncAuthStoreUser(updated)
    invalidateCache('account:profile')
    return updated
  },

  async uploadAvatar(file: File) {
    const result = await userApiService.uploadAvatar(file)
    syncAuthStoreUser(result.user)
    invalidateCache()
    return result
  },

  async removeAvatar() {
    const updated = await userApiService.removeAvatar()
    syncAuthStoreUser(updated)
    invalidateCache()
    return updated
  },

  async loadFavorites(force = false) {
    return fetchWithCache(
      'account:favorites',
      () => userApiService.listFavorites(),
      { ttlMs: 15_000, force },
    )
  },

  async readStatelessJwtSession() {
    return authApiService.getMe()
  },

  async rotateSessionTokens() {
    const session = await authApiService.refresh()
    useAuthStore().setSession(session.accessToken, session.user)
    return session
  },

  // Notification CRUD state (for Member Notification page)
  notifications: memberNotifications,

  createNotification(title: string, message: string, category: ChefNotificationItem['category'] = 'REMINDER') {
    memberNotifications.value = [
      {
        id: `notif-${Date.now()}`,
        title,
        message,
        category,
        read: false,
        createdAt: new Date().toISOString(),
      },
      ...memberNotifications.value,
    ]
  },

  toggleNotificationRead(id: string) {
    memberNotifications.value = memberNotifications.value.map((n) =>
      n.id === id ? { ...n, read: !n.read } : n,
    )
  },

  deleteNotification(id: string) {
    memberNotifications.value = memberNotifications.value.filter((n) => n.id !== id)
  },

  feedbackHistory,

  submitFeedback(subject: string, category: string, message: string) {
    feedbackHistory.value = [
      {
        id: `fb-${Date.now()}`,
        subject,
        category,
        message,
        status: 'Submitted',
        createdAt: new Date().toISOString(),
      },
      ...feedbackHistory.value,
    ]
  },
}
