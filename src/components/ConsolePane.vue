<script setup lang="ts">
import { logMenu } from "../menus";
import { computed, ref } from "vue";
import { ui, fail } from "../store";
import { prefs, t } from "../preferences";
const filter = ref("");
const lines = computed(() =>
  ui.logs.filter((l) => l.toLowerCase().includes(filter.value.toLowerCase())),
);
async function copy() {
  try {
    await navigator.clipboard.writeText(lines.value.join("\n"));
  } catch (e) {
    fail(e);
  }
}
</script>
<template>
  <aside
    class="console panel flexcol"
    @contextmenu="logMenu($event, undefined, lines)"
  >
    <div class="toolbar">
      <span class="logLabel">{{ t("Log") }}</span><span class="grow" />
      <div class="connected">
        <button :disabled="!ui.logs.length" @click="ui.logs = []">
          {{ t("Clear") }}</button><button
          :disabled="!lines.length"
          @click="copy"
        >
          {{ t("Copy") }}</button
        ><button @click="prefs.console = false">{{ t("Hide") }}</button>
      </div>
    </div>
    <div class="scroll grow pad">
      <div
        v-for="line in lines"
        class="logLine"
        @contextmenu="logMenu($event, line, lines)"
      >
        <span>›</span>
        <pre>{{ line }}</pre>
      </div>
    </div>
    <label class="row"
      ><Icon name="search" :size="15" /><input
        v-model="filter"
        :placeholder="t('Search')"
    /></label>
  </aside>
</template>
