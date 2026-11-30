<script setup lang="ts">
import { ArrowRight, Plus } from 'lucide-vue-next'

interface Props {
  title: string
  subtitle?: string
  description: string
  ctaLabel?: string
  imageSrc: string
  statValue: string
  statLabel: string
  avatarNames?: string[]
  fullscreen?: boolean
}

withDefaults(defineProps<Props>(), {
  subtitle: '',
  ctaLabel: 'Get Started',
  avatarNames: () => ['VK', 'SP', 'DC'],
  fullscreen: false,
})

defineEmits<{ (e: 'cta'): void }>()
</script>

<template>
  <section
    :class="
      fullscreen
        ? 'rounded-none min-h-[calc(100svh-6.5rem)] sm:min-h-[calc(100svh-3.625rem)] p-6 sm:p-15 lg:p-20'
        : 'min-h-85 sm:min-h-105 rounded-3xl p-6 sm:p-10'
    "
    class="group relative w-full h-full overflow-hidden flex items-end"
  >
    <!-- Background Image -->
    <img
      :src="imageSrc"
      :alt="title"
      class="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-1000 ease-out group-hover:scale-103 motion-reduce:transform-none"
    />

    <!-- Sage / Olive Green Left-to-Right Scrim matching Hero Design -->
    <div
      class="absolute inset-0 bg-linear-to-tr from-[#637a38]/95 via-[#728156]/65 to-black/15"
    ></div>

    <!-- Bottom Content Row -->
    <div class="relative z-10 w-full flex flex-col sm:flex-row sm:items-end justify-between gap-6 pt-16">
      <!-- Left: Headline, Description, Pill CTA -->
      <div class="hero-reveal max-w-2xl space-y-4">
        <h1
          :class="fullscreen ? 'text-4xl sm:text-6xl lg:text-7xl' : 'text-3xl sm:text-5xl'"
          class="font-extrabold tracking-tight leading-[1.05] text-white"
        >
          <span class="block">{{ title }}</span>
          <span v-if="subtitle" class="block">{{ subtitle }}</span>
        </h1>

        <p class="text-xs sm:text-sm text-white/90 leading-relaxed max-w-md">
          {{ description }}
        </p>

        <button
          type="button"
          @click="$emit('cta')"
          class="group/cta inline-flex items-center gap-2 rounded-full bg-white text-foreground hover:bg-secondary px-5 py-2.5 text-xs sm:text-sm font-semibold shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-97 cursor-pointer"
        >
          <span>{{ ctaLabel }}</span>
          <ArrowRight class="w-4 h-4 transition-transform duration-300 group-hover/cta:translate-x-1" />
        </button>
      </div>

      <!-- Right: Frosted Glass Community Stat Card -->
      <div class="hero-reveal-delayed self-start sm:self-end rounded-2xl bg-black/35 backdrop-blur-md border border-white/15 p-4 text-white w-48 sm:w-52 space-y-2.5 shrink-0 transition-all duration-300 hover:-translate-y-1 hover:bg-black/45 hover:border-white/25">
        <div class="flex items-center -space-x-2">
          <span
            v-for="initials in avatarNames"
            :key="initials"
            class="w-7 h-7 rounded-full bg-secondary text-secondary-foreground border-2 border-white/90 text-[10px] font-bold flex items-center justify-center transition-transform duration-300 hover:scale-110"
          >
            {{ initials }}
          </span>
          <span class="w-7 h-7 rounded-full bg-primary text-primary-foreground border-2 border-white/90 flex items-center justify-center">
            <Plus class="w-3.5 h-3.5" />
          </span>
        </div>

        <div>
          <p class="text-xl sm:text-2xl font-extrabold leading-tight">{{ statValue }}</p>
          <p class="text-[11px] text-white/85 leading-snug mt-0.5">{{ statLabel }}</p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
@keyframes heroFadeUp {
  from {
    opacity: 0;
    transform: translateY(18px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.hero-reveal {
  animation: heroFadeUp 620ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.hero-reveal-delayed {
  animation: heroFadeUp 680ms cubic-bezier(0.22, 1, 0.36, 1) 120ms both;
}

@media (prefers-reduced-motion: reduce) {
  .hero-reveal,
  .hero-reveal-delayed {
    animation: none !important;
  }
}
</style>
