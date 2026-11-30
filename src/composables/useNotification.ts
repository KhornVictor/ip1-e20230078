import { ref, readonly } from 'vue'
import type { NotificationType } from '../components/ui/card/NotificationCard.vue'

export interface NotificationState {
  visible: boolean
  type: NotificationType
  title: string
  message: string
  actionLabel?: string
  onAction?: (() => void) | null
}

const state = ref<NotificationState>({
  visible: false,
  type: 'error',
  title: '',
  message: '',
  actionLabel: '',
  onAction: null,
})

let timer: ReturnType<typeof setTimeout> | null = null

export function useNotification() {
  function trigger(options: {
    type?: NotificationType
    title?: string
    message: string
    actionLabel?: string
    duration?: number
    onAction?: () => void
  }) {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }

    state.value = {
      visible: true,
      type: options.type || 'error',
      title: options.title || '',
      message: options.message,
      actionLabel: options.actionLabel || '',
      onAction: options.onAction || null,
    }

    const duration = options.duration ?? 5000
    if (duration > 0) {
      timer = setTimeout(() => {
        dismiss()
      }, duration)
    }
  }

  function notifyClientError(message: string, title = 'Client Error') {
    trigger({ type: 'error', title, message })
  }

  function notifyInconvenience(
    message: string,
    title = 'Service Inconvenience',
    actionLabel = 'Try Again',
    onAction?: () => void,
  ) {
    trigger({ type: 'warning', title, message, actionLabel, onAction })
  }

  function notifySuccess(message: string, title = 'Success') {
    trigger({ type: 'success', title, message })
  }

  function notifyInfo(message: string, title = 'Notice') {
    trigger({ type: 'info', title, message })
  }

  function dismiss() {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    state.value.visible = false
  }

  return {
    notification: readonly(state),
    trigger,
    notifyClientError,
    notifyInconvenience,
    notifySuccess,
    notifyInfo,
    dismiss,
  }
}
