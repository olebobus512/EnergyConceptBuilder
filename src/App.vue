<script setup lang="ts">
import { onMounted, watch, nextTick } from "vue";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ui, project, save, fail, dirty, markClosed } from "./store";
import { prefs, t } from "./preferences";
import Manager from "./components/Manager.vue";
import Settings from "./components/Settings.vue";
import ContextMenu from "./components/ContextMenu.vue";
import Workspace from "./components/Workspace.vue";
watch(
  () => ui.dialog,
  () =>
    nextTick(() =>
      document.querySelector<HTMLInputElement>("[autofocus]")?.focus(),
    ),
);
onMounted(() => {
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !ui.busy) {
      if (ui.error) ui.error = "";
      else ui.dialog = "";
    }
  });
  document.addEventListener("pointermove", (ev) => {
    if (prefs.spot) {
      document.documentElement.style.setProperty("--x", ev.clientX + "px");
      document.documentElement.style.setProperty("--y", ev.clientY + "px");
    }
  });
  if ("__TAURI_INTERNALS__" in window)
    getCurrentWindow().onCloseRequested(async (ev) => {
      ev.preventDefault();
      if (ui.busy || ui.checking) {
        ui.error = "Finish or cancel the current operation first.";
        return;
      }
      try {
        await save();
        if (!dirty.value) {
          markClosed();
          await getCurrentWindow().destroy();
        }
      } catch (e) {
        fail(e);
      }
    });
});
</script>
<template>
  <ContextMenu /><Workspace v-if="project" /><Manager v-else /><Settings
    v-if="ui.dialog === 'settings'"
  />
  <div v-if="ui.busy" class="busy"><span /></div>
  <div v-if="ui.error" class="shade error">
    <div class="dialog narrow">
      <Icon name="warn" />
      <pre>{{ ui.error }}</pre>
      <div class="actions">
        <button
          v-if="dirty"
          @click="
            ui.error = '';
            ui.dialog = 'export';
          "
        >
          {{ t("Export") }}</button><button
          class="primary"
          @click="ui.error = ''"
        >
          {{ t("Close") }}
        </button>
      </div>
    </div>
  </div>
</template>
