<script setup lang="ts">
import { ref, reactive, computed } from 'vue'
import { Eye, EyeClosed } from 'lucide-vue-next'

interface Props {
  mode?: 'login' | 'register'
  brandName?: string
  videoId?: string
  headline?: string
  description?: string
  tagline?: string
  loading?: boolean
  errorMessage?: string
}

const props = withDefaults(defineProps<Props>(), {
  mode: 'login',
  brandName: 'Recipe Sharing',
  videoId: 'dA0VGEbbw4g',
  headline: 'Try Cuisines',
  description:
    "Log in to unlock exclusive deals, plan your dream escapes, and pick up where you left off. Whether it's mountains, beaches, or city lights",
  tagline: 'Your journey starts here.',
  loading: false,
  errorMessage: '',
})

const emit = defineEmits<{
  (e: 'login', payload: { name?: string; email: string; password: string; rememberMe: boolean }): void
  (e: 'google-login'): void
  (e: 'forgot-password'): void
  (e: 'sign-up'): void
}>()

const form = reactive({
  name: '',
  email: '',
  password: '',
  rememberMe: false,
})

const showPassword = ref(false)
const videoEmbedUrl = computed(() => {
  if (!props.videoId) return ''
  return `https://www.youtube.com/embed/${props.videoId}?autoplay=1&mute=1&loop=1&playlist=${props.videoId}&controls=0&showinfo=0&rel=0&modestbranding=1&playsinline=1&iv_load_policy=3&disablekb=1&fs=0`
})

function handleSubmit() {
  emit('login', {
    name: props.mode === 'register' ? form.name : undefined,
    email: form.email,
    password: form.password,
    rememberMe: form.rememberMe,
  })
}
</script>

<template>
  <div
    class="w-full max-w-5xl rounded-4xl bg-(--card) p-3 sm:p-4 lg:p-5 border shadow-[0_25px_60px_-15px_rgba(0,0,0,0.6)] flex flex-col lg:flex-row-reverse gap-4 transition-all duration-300"
  >
    <div
      class="w-full lg:w-1/2 min-h-95 sm:min-h-115 lg:min-h-145 rounded-3xl relative overflow-hidden flex flex-col justify-between p-6 sm:p-8 lg:p-10 text-white"
    >
      <div v-if="videoEmbedUrl" class="absolute inset-0 overflow-hidden pointer-events-none z-0">
        <iframe
          class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[180%] min-w-[180%] h-[180%] min-h-[180%] max-w-none pointer-events-none scale-135 object-cover"
          :src="videoEmbedUrl"
          title="Card Background Video"
          frameborder="0"
          allow="
            accelerometer;
            autoplay;
            clipboard-write;
            encrypted-media;
            gyroscope;
            picture-in-picture;
          "
        ></iframe>
      </div>

      <div
        class="absolute inset-0 bg-linear-to-t from-(--primary)/90 via-(--primary)/45 to-(--primary)/35 backdrop-blur-[1px] z-1"
      ></div>

      <div
        class="absolute -top-24 -left-24 w-60 h-60 bg-(--card) rounded-full blur-3xl pointer-events-none z-1"
      ></div>
      <div
        class="absolute -bottom-24 -right-24 w-60 h-60 bg-sage-400/20 rounded-full blur-3xl pointer-events-none z-1"
      ></div>

      <!-- Top: Brand / Logo -->
      <div class="relative z-10 flex items-center">
        <span class="text-base font-secondary tracking-widest uppercase text-white drop-shadow-md">
          {{ props.brandName }}
        </span>
      </div>

      <!-- Bottom: Hero Typography -->
      <div class="relative z-10 mt-auto pt-12">
        <h2
          class="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight uppercase leading-[1.05] whitespace-pre-line text-white mb-4 drop-shadow-lg"
        >
          {{ props.headline }}
        </h2>
        <p class="text-xs sm:text-sm text-gray-200/90 leading-relaxed max-w-md drop-shadow">
          {{ props.description }}
        </p>
        <p class="text-sm sm:text-base font-secondary text-white/95 mt-3 drop-shadow tracking-wide">
          {{ props.tagline }}
        </p>
      </div>
    </div>

    <!-- Right Column: Solid White / Dark Theme Login Form Panel -->
    <div
      class="w-full lg:w-1/2 rounded-3xl bg-(--card) text-(--card-foreground) flex items-center justify-center px-4 py-8 sm:px-8 sm:py-10 lg:px-12 lg:py-12"
    >
      <div class="w-full max-w-sm sm:max-w-md space-y-6">
        <!-- Header -->
        <div>
          <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            {{ props.mode === 'register' ? 'Register' : 'Login' }}
          </h1>
          <p class="mt-2 text-xs sm:text-sm text-muted-foreground font-normal">
            {{
              props.mode === 'register'
                ? 'Create your CookShare account to share recipes.'
                : 'Welcome back! Please enter your details.'
            }}
          </p>
        </div>

        <!-- Error Alert -->
        <div
          v-if="props.errorMessage"
          class="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 text-xs font-medium border border-red-100 dark:border-red-900/50"
        >
          {{ props.errorMessage }}
        </div>

        <!-- Form -->
        <form @submit.prevent="handleSubmit" class="space-y-4">
          <!-- Name Field (Register only) -->
          <div v-if="props.mode === 'register'">
            <label
              for="full-name"
              class="block text-xs sm:text-sm font-semibold text-foreground/80 mb-1.5"
            >
              Full Name
            </label>
            <input
              id="full-name"
              v-model="form.name"
              type="text"
              required
              autocomplete="name"
              placeholder="Enter your name"
              class="w-full px-4 py-2.5 sm:py-3 text-sm text-foreground placeholder:text-muted-foreground bg-background border border-input rounded-lg focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all duration-150"
            />
          </div>

          <!-- Email Field -->
          <div>
            <label
              for="email"
              class="block text-xs sm:text-sm font-semibold text-foreground/80 mb-1.5"
            >
              Email
            </label>
            <input
              id="email"
              v-model="form.email"
              type="email"
              required
              autocomplete="email"
              placeholder="Enter your email"
              class="w-full px-4 py-2.5 sm:py-3 text-sm text-foreground placeholder:text-muted-foreground bg-background border border-input rounded-lg focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all duration-150"
            />
          </div>

          <!-- Password Field -->
          <div>
            <label
              for="password"
              class="block text-xs sm:text-sm font-semibold text-foreground/80 mb-1.5"
            >
              Password
            </label>
            <div class="relative">
              <input
                id="password"
                v-model="form.password"
                :type="showPassword ? 'text' : 'password'"
                required
                autocomplete="current-password"
                placeholder="••••••••"
                class="w-full px-4 py-2.5 sm:py-3 pr-11 text-sm text-foreground placeholder:text-muted-foreground bg-background border border-input rounded-lg focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all duration-150"
              />
              <!-- Password visibility toggle button -->
              <button
                type="button"
                @click="showPassword = !showPassword"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1 focus:outline-none transition-colors"
                tabindex="-1"
                :aria-label="showPassword ? 'Hide password' : 'Show password'"
              >
                <EyeClosed v-if="!showPassword"/>
                <Eye v-else/>
              </button>
            </div>
          </div>

          <!-- Remember Me & Forgot Password Row -->
          <div class="flex items-center justify-between text-xs sm:text-sm pt-0.5">
            <label class="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                v-model="form.rememberMe"
                class="w-4 h-4 rounded border-input text-primary focus:ring-primary accent-primary"
              />
              <span class="text-muted-foreground font-normal">Remember me</span>
            </label>
            <button
              type="button"
              @click="emit('forgot-password')"
              class="font-bold text-primary hover:underline focus:outline-none cursor-pointer"
            >
              Forgot password
            </button>
          </div>

          <!-- Sign In Button -->
          <button
            type="submit"
            :disabled="props.loading"
            class="w-full mt-2 py-3 px-4 rounded-lg bg-primary hover:bg-primary-hover active:scale-[0.99] text-primary-foreground font-medium text-sm transition-all duration-150 shadow-sm disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
          >
            <svg
              v-if="props.loading"
              class="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                class="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                stroke-width="4"
              ></circle>
              <path
                class="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              ></path>
            </svg>
            <span>{{ props.mode === 'register' ? 'Create Account' : 'Sign in' }}</span>
          </button>
          <!-- OR Divider -->
          <div class="flex items-center my-4">
            <div class="flex-1 border-t border-border"></div>
            <span class="px-3 text-xs font-medium uppercase text-muted-foreground tracking-wider">
              or
            </span>
            <div class="flex-1 border-t border-border"></div>
          </div>
          <!-- Sign in with Google Button -->
          <button
            type="button"
            @click="emit('google-login')"
            class="w-full py-2.5 px-4 rounded-lg border border-input bg-card hover:bg-accent hover:text-accent-foreground active:scale-[0.99] transition-all duration-150 flex items-center justify-center gap-3 text-sm font-medium text-foreground/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)] cursor-pointer"
          >
            <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.27 21.43 7.35 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.17 0 9.99 0 12s.45 3.83 1.25 5.42l4.03-3.15z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.35 0 3.27 2.57 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
              />
            </svg>
            <span>Sign in with Google</span>
          </button>
        </form>

        <!-- Don't have an account? Sign up -->
        <p class="text-center text-xs sm:text-sm text-muted-foreground pt-2">
          {{ props.mode === 'register' ? 'Already have an account?' : "Don't have an account?" }}
          <button
            type="button"
            @click="emit('sign-up')"
            class="font-bold text-primary hover:underline focus:outline-none cursor-pointer ml-1"
          >
            {{ props.mode === 'register' ? 'Sign in' : 'Sign up' }}
          </button>
        </p>
      </div>
    </div>
  </div>
</template>
