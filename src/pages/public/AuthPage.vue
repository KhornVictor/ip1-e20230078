<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft } from 'lucide-vue-next'
import CardLoginCard from '@/components/ui/card/CardLoginCard.vue'
import { useNotification } from '@/composables/useNotification'
import { useAuthSession } from '@/hooks/useAuthSession'
import { extractApiErrorMessage } from '@/services/unwrap'

const route = useRoute()
const router = useRouter()
const { loginWithCredentials, registerAccount } = useAuthSession()
const { notifyInconvenience, notifyInfo, notifySuccess } = useNotification()

const mode = computed<'login' | 'register'>(() =>
  route.meta.authMode === 'register' ? 'register' : 'login',
)
const loading = ref(false)
const errorMessage = ref('')

async function handleSubmit(payload: {
  name?: string
  email: string
  password: string
  rememberMe: boolean
}) {
  if (mode.value === 'register' && !payload.name?.trim()) {
    errorMessage.value = 'Please enter your full name.'
    return
  }

  loading.value = true
  errorMessage.value = ''
  try {
    const session =
      mode.value === 'register'
        ? await registerAccount(payload.name?.trim() ?? '', payload.email, payload.password)
        : await loginWithCredentials(payload.email, payload.password)

    notifySuccess(`Welcome, ${session.user.name}!`, mode.value === 'register' ? 'Account Created' : 'Signed In')

    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : ''
    if (redirect) {
      await router.replace(redirect)
      return
    }

    if (session.user.role === 'ADMIN') {
      await router.replace('/admin/recipes')
    } else if (session.user.role === 'MEMBER') {
      await router.replace('/member/recipes')
    } else {
      await router.replace('/explore')
    }
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(
      error,
      'Authentication failed. Please check your credentials.',
    )
  } finally {
    loading.value = false
  }
}

async function quickLogin(email: string, password: string) {
  await handleSubmit({ email, password, rememberMe: true })
}

function toggleMode() {
  errorMessage.value = ''
  void router.push(mode.value === 'login' ? '/register' : '/login')
}

function handleGoogleNotice() {
  notifyInconvenience(
    'Google OAuth is unavailable in local demo mode. Use your CookShare email/password or quick demo accounts below.',
    'OAuth Notice',
  )
}

function handleForgotPassword() {
  notifyInfo(
    'Ask an Admin to reset demo credentials or register a new USER account.',
    'Password Help',
  )
}
</script>

<template>
  <section class="min-h-screen w-full relative overflow-hidden bg-background flex flex-col items-center justify-center px-4 py-8 sm:px-6 gap-6">
    <!-- Subtle Ambient Background Accents -->
    <div class="pointer-events-none absolute -top-28 -right-28 w-80 h-80 rounded-full bg-primary/15 blur-3xl"></div>
    <div class="pointer-events-none absolute -bottom-28 -left-28 w-80 h-80 rounded-full bg-secondary/60 blur-3xl"></div>

    <!-- Top Back Link -->
    <div class="relative z-10 w-full max-w-5xl flex items-center justify-between">
      <button
        type="button"
        @click="void router.push('/explore')"
        class="inline-flex items-center gap-2 rounded-full border border-border bg-card hover:bg-muted px-4 py-1.5 text-xs font-medium text-foreground shadow-xs transition-colors cursor-pointer"
      >
        <ArrowLeft class="w-3.5 h-3.5 text-primary" />
        <span>Back to Explore</span>
      </button>
    </div>

    <!-- Auth Card -->
    <div class="relative z-10 w-full flex justify-center">
      <CardLoginCard
        :mode="mode"
        :loading="loading"
        :error-message="errorMessage"
        brand-name="CookShare"
        headline="Discover Cook & Share"
        description="Explore authentic Cambodian recipes, structured ingredients, and step-by-step instructions shared by home cooks."
        tagline="Your kitchen starts here."
        @login="handleSubmit"
        @sign-up="toggleMode"
        @google-login="handleGoogleNotice"
        @forgot-password="handleForgotPassword"
      />
    </div>

    <!-- Quick Demo Credentials Bar (PostgreSQL Seed Accounts) -->
    <div class="relative z-10 w-full max-w-2xl">
      <div class="rounded-2xl border border-border bg-card/95 backdrop-blur px-4 py-2.5 shadow-sm flex flex-wrap items-center justify-between gap-2 text-xs">
        <span class="font-semibold text-muted-foreground">Seeded Demo Logins (CookShare123!):</span>
        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            :disabled="loading"
            @click="quickLogin('user@cookshare.itc.kh', 'CookShare123!')"
            class="px-2.5 py-1 rounded-full border border-border bg-secondary text-secondary-foreground hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer disabled:opacity-50"
          >
            User (Sokha)
          </button>
          <button
            type="button"
            :disabled="loading"
            @click="quickLogin('victor.khorn@student.itc.edu.kh', 'CookShare123!')"
            class="px-2.5 py-1 rounded-full border border-border bg-secondary text-secondary-foreground hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer disabled:opacity-50"
          >
            Member (Victor)
          </button>
          <button
            type="button"
            :disabled="loading"
            @click="quickLogin('moderator@cookshare.itc.kh', 'CookShare123!')"
            class="px-2.5 py-1 rounded-full border border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive hover:text-destructive-foreground transition-colors cursor-pointer disabled:opacity-50"
          >
            Admin (Dara)
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
