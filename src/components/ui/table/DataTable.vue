<script setup lang="ts">
export interface TableColumn {
  key: string
  label: string
}

defineProps<{
  title: string
  columns: TableColumn[]
  rows: Record<string, unknown>[]
}>()
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <h2 class="text-xl font-bold text-foreground">{{ title }}</h2>
      <span class="text-xs text-muted-foreground">{{ rows.length }} records</span>
    </div>

    <div class="overflow-x-auto rounded-xl border border-border bg-card">
      <table class="w-full text-left text-sm border-collapse">
        <thead class="bg-muted text-foreground border-b border-border">
          <tr>
            <th
              v-for="col in columns"
              :key="col.key"
              class="px-4 py-3 font-semibold text-xs uppercase tracking-wider border-r last:border-r-0 border-border"
            >
              {{ col.label }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="rows.length === 0">
            <td :colspan="columns.length" class="px-4 py-8 text-center text-muted-foreground text-xs">
              No records found.
            </td>
          </tr>
          <tr
            v-for="(row, idx) in rows"
            :key="idx"
            class="border-b last:border-b-0 border-border even:bg-muted/30"
          >
            <td
              v-for="col in columns"
              :key="col.key"
              class="px-4 py-3 text-xs sm:text-sm border-r last:border-r-0 border-border align-middle"
            >
              <slot name="cell" :row="row" :col-key="col.key">
                {{ row[col.key] ?? '—' }}
              </slot>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
