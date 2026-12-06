<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'

interface Props {
  tag?: string
  scrollContainer?: HTMLElement | null
  resetKey?: string
  holdDurationMs?: number
}

const props = withDefaults(defineProps<Props>(), {
  tag: 'div',
  scrollContainer: null,
  resetKey: '',
  holdDurationMs: 320,
})

const hostRef = ref<HTMLElement | null>(null)
const bottomBoundaryStrength = ref(0)
const mouseEdgeXPercent = ref(50)
let bottomTimer: ReturnType<typeof setTimeout> | null = null
let lastTouchY: number | null = null

watch(
  () => props.resetKey,
  () => {
    bottomBoundaryStrength.value = 0
  },
)

function updateEdgePointerX(clientX: number | undefined) {
  if (typeof clientX !== 'number' || Number.isNaN(clientX)) return
  const host = hostRef.value
  if (!host) return
  const rect = host.getBoundingClientRect()
  if (rect.width <= 0) return
  const percent = ((clientX - rect.left) / rect.width) * 100
  mouseEdgeXPercent.value = Math.min(100, Math.max(0, percent))
}

function getActiveScrollElement(target?: EventTarget | null): HTMLElement | null {
  if (typeof HTMLElement !== 'undefined' && target instanceof HTMLElement) {
    const inner = target.closest('.thin-scrollbar') as HTMLElement | null
    if (inner && (hostRef.value?.contains(inner) || props.scrollContainer?.contains(inner))) {
      return inner
    }
  }
  if (props.scrollContainer) {
    return props.scrollContainer
  }
  const fallback = hostRef.value?.querySelector('.thin-scrollbar') as HTMLElement | null
  return fallback ?? hostRef.value
}

function triggerBottomBlur(deltaY: number) {
  const impulse = Math.min(0.75, Math.max(0.25, Math.abs(deltaY) / 160))
  bottomBoundaryStrength.value = Math.min(
    1,
    Math.max(bottomBoundaryStrength.value * 0.6 + impulse, impulse),
  )
  if (bottomTimer) clearTimeout(bottomTimer)
  bottomTimer = setTimeout(() => {
    bottomBoundaryStrength.value = 0
  }, props.holdDurationMs)
}

const bottomBlurStyle = computed(() => {
  const strength = bottomBoundaryStrength.value
  const scaleY = strength > 0 ? (0.65 + strength * 0.7).toFixed(2) : '0.65'
  const blurPx = (4 + strength * 10).toFixed(1)
  return {
    '--edge-x': `${mouseEdgeXPercent.value.toFixed(1)}%`,
    opacity: strength > 0 ? Math.min(1, 0.35 + strength * 0.65).toFixed(2) : '0',
    transform: `scaleY(${scaleY})`,
    backdropFilter: `blur(${blurPx}px)`,
    WebkitBackdropFilter: `blur(${blurPx}px)`,
  }
})

function checkBottomOverscroll(deltaY: number, target?: EventTarget | null) {
  if (deltaY <= 0) return
  const el = getActiveScrollElement(target)
  if (!el) return

  const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2
  if (atBottom) {
    triggerBottomBlur(deltaY)
  }
}

function handleMouseMove(event: MouseEvent) {
  updateEdgePointerX(event.clientX)
}

function handleWheel(event: WheelEvent) {
  updateEdgePointerX(event.clientX)
  checkBottomOverscroll(event.deltaY, event.target)
}

function handleTouchStart(event: TouchEvent) {
  const touch = event.touches[0]
  lastTouchY = touch?.clientY ?? null
  updateEdgePointerX(touch?.clientX)
}

function handleTouchMove(event: TouchEvent) {
  const touch = event.touches[0]
  const currentY = touch?.clientY
  if (currentY === undefined || lastTouchY === null) return
  updateEdgePointerX(touch?.clientX)
  const deltaY = lastTouchY - currentY
  lastTouchY = currentY
  if (deltaY < 4) return
  checkBottomOverscroll(deltaY, event.target)
}

const eventTarget = computed<HTMLElement | null>(() => props.scrollContainer ?? hostRef.value)

function attachListeners(el: HTMLElement) {
  el.addEventListener('mousemove', handleMouseMove, { passive: true })
  el.addEventListener('wheel', handleWheel, { passive: true })
  el.addEventListener('touchstart', handleTouchStart, { passive: true })
  el.addEventListener('touchmove', handleTouchMove, { passive: true })
}

function detachListeners(el: HTMLElement) {
  el.removeEventListener('mousemove', handleMouseMove)
  el.removeEventListener('wheel', handleWheel)
  el.removeEventListener('touchstart', handleTouchStart)
  el.removeEventListener('touchmove', handleTouchMove)
}

watch(
  eventTarget,
  (nextEl, prevEl) => {
    if (prevEl) detachListeners(prevEl)
    if (nextEl) attachListeners(nextEl)
  },
  { immediate: true, flush: 'post' },
)

onBeforeUnmount(() => {
  if (eventTarget.value) {
    detachListeners(eventTarget.value)
  }
  if (bottomTimer) {
    clearTimeout(bottomTimer)
    bottomTimer = null
  }
})
</script>

<template>
  <component
    :is="tag"
    ref="hostRef"
    class="relative overflow-x-clip"
  >
    <slot />
    <div
      aria-hidden="true"
      data-scroll-edge="bottom"
      :class="bottomBoundaryStrength > 0 ? 'opacity-100 duration-0' : 'opacity-0 duration-300'"
      :style="bottomBlurStyle"
      class="edge-blur-bottom origin-bottom pointer-events-none absolute inset-x-0 bottom-0 h-16 z-20 transition-[opacity,transform] ease-out"
    />
  </component>
</template>

<style scoped>
.edge-blur-bottom {
  background:
    radial-gradient(
      55% 100% at var(--edge-x, 50%) 100%,
      color-mix(in srgb, var(--primary) 85%, transparent) 0%,
      color-mix(in srgb, var(--primary) 42%, transparent) 50%,
      transparent 100%
    ),
    linear-gradient(
      to top,
      color-mix(in srgb, var(--primary) 55%, transparent),
      transparent 85%
    );
  mask-image: linear-gradient(to top, black 25%, transparent 100%);
  -webkit-mask-image: linear-gradient(to top, black 25%, transparent 100%);
}
</style>
