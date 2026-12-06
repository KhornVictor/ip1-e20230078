<template>
  <div
    aria-hidden="true"
    class="rounded-xl border border-border bg-card overflow-hidden flex flex-col justify-between animate-pulse"
  >
    <div>
      <!-- Thumbnail Skeleton -->
      <div class="aspect-16/10 w-full bg-primary/15 dark:bg-muted" />

      <!-- Body Skeleton matching RecipeCard spacing and line heights -->
      <div class="p-4 space-y-2">
        <div class="flex items-center justify-between">
          <div class="h-3.5 w-16 rounded-md bg-primary/15 dark:bg-muted" />
          <div class="h-4 w-12 rounded bg-secondary/90 dark:bg-muted" />
        </div>
        <div class="h-5 w-4/5 rounded-md bg-primary/20 dark:bg-muted" />
        <div class="space-y-1.5 min-h-[2.45rem]">
          <div class="h-3 w-full rounded bg-primary/10 dark:bg-muted/80" />
          <div class="h-3 w-2/3 rounded bg-primary/10 dark:bg-muted/80" />
        </div>
      </div>
    </div>

    <!-- Footer Skeleton -->
    <div class="px-4 py-2.5 border-t border-border bg-muted/40 flex items-center justify-between">
      <div class="h-3.5 w-24 rounded bg-primary/15 dark:bg-muted" />
      <div class="h-3.5 w-10 rounded bg-primary/15 dark:bg-muted" />
    </div>
  </div>
</template>
