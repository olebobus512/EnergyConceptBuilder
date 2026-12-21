<script setup lang="ts">
import { computed, ref } from "vue";
import {
  all,
  ui,
  analysis,
  select,
  panel,
  highlight,
  task,
  importFiles,
  reports,
  create,
} from "../store";
import { prefs, t } from "../preferences";
import { browserMenu, entityMenu, logMenu } from "../menus";
import { command as c, showMenu, clipboard } from "../contextMenu";
import Media from "./Media.vue";
const search = ref(""),
  list = ref(false),
  filter = ref(""),
  folder = ref("");
const assets = computed(() => all.value.filter((e) => e.kind === "Asset"));
const filtered = computed(() =>
  assets.value.filter(
    (a) =>
      (!folder.value || folder.value === a.parent) &&
      a.name.toLowerCase().includes(search.value.toLowerCase()) &&
      a.file.endsWith(filter.value),
  ),
);
function context(ev: MouseEvent) {
  if (ui.tab === "Output") logMenu(ev);
  else
    browserMenu(
      ev,
      list.value,
      () => (list.value = !list.value),
      () => {
        filter.value = "";
        folder.value = "";
        search.value = "";
      },
    );
}
</script>
<template>
  <div class="panel flexcol dock" @contextmenu="context">
    <div class="toolbar wrap">
      <div class="connected">
        <button
          v-for="v in ['Content', 'Problems', 'Output', 'Verification']"
          :class="{ active: ui.tab === v }"
          @click="panel(v)"
        >
          {{ t(v)
          }}<small v-if="v === 'Problems'">{{ analysis.issues.length }}</small>
        </button>
      </div>
      <span class="grow" />
      <template v-if="ui.tab === 'Content'">
        <select v-model="folder">
          <option value="">/ Assets</option>
          <option
            v-for="a in all.filter((e) => e.kind === 'Category')"
            :value="a.id"
          >
            {{ a.name }}
          </option>
        </select>
        <select v-model="filter">
          <option value="">{{ t("All") }}</option>
          <option
            v-for="v in new Set(
              assets.map((a) => a.file.slice(a.file.lastIndexOf('.'))),
            )"
          >
            {{ v }}
          </option>
        </select>
        <input
          v-model="search"
          :placeholder="t('Search')"
          style="width: 105px"
        /><input
          v-if="!list"
          v-model.number="prefs.thumb"
          type="range"
          min="50"
          max="140"
        /><button @click="list = !list">
          <Icon :name="list ? 'grid' : 'list'" /></button
        ><button class="soft" :title="t('Import')" @click="task(importFiles)">
          <Icon name="import" /><span>{{ t("Import") }}</span>
        </button></template
      >
    </div>
    <div
      v-if="ui.tab === 'Content'"
      class="scroll pad"
      :class="list ? 'stack' : 'gallery'"
    >
      <button
        v-for="a in filtered"
        :key="a.id"
        class="tile"
        @contextmenu="entityMenu($event, a)"
        :style="
          list
            ? {}
            : { width: prefs.thumb + 22 + 'px', flexDirection: 'column' }
        "
        draggable="true"
        @dragstart="
          $event.dataTransfer?.setData('text/ecb', a.id);
          ui.selected = [a.id];
        "
        @click="select(a.id)"
      >
        <div
          :style="{
            width: (list ? 22 : prefs.thumb) + 'px',
            height: (list ? 22 : prefs.thumb * 0.7) + 'px',
          }"
        >
          <Media :asset="a" thumb />
        </div>
        <span class="clip">{{ a.name }}</span>
      </button>
      <div class="empty" v-if="!filtered.length">
        <Icon name="Asset" />0 · {{ t("Assets") }}
      </div>
    </div>
    <div v-else-if="ui.tab === 'Problems'" class="scroll pad">
      <button
        v-for="i in analysis.issues"
        @contextmenu="
          showMenu($event, t('Problems'), [
            c('Open', 'go', () => {
              select(i.id);
              highlight(i.field);
            }),
            c('Copy message', 'copy', () => clipboard(i.message)),
          ])
        "
        class="line"
        @click="
          select(i.id);
          highlight(i.field);
        "
      >
        <b :class="i.level">{{ i.level }}</b>{{
          all.find((e) => e.id === i.id)?.name
        }}
        · {{ i.message }}</button
      ><small v-if="!analysis.issues.length">0 · {{ t("Problems") }}</small>
    </div>
    <div v-else-if="ui.tab === 'Output'" class="scroll pad">
      <pre v-for="line in ui.logs" @contextmenu="logMenu($event, line)">{{
        line
      }}</pre>
    </div>
    <div v-else class="scroll pad">
      <button
        class="line"
        v-for="e in all.filter((e) => e.rt || e.antt)"
        @contextmenu="
          entityMenu($event, e, [
            c('Rattle', 'Rattle', () => select(e.id, 'Rattle')),
          ])
        "
        @click="select(e.id, 'Rattle')"
      >
        {{ e.name }} ·
        {{
          reports.find((r) => r.id === e.id)?.status || "Not Checked"
        }}</button
      ><small v-if="!all.some((e) => e.rt || e.antt)">Not Specified</small>
    </div>
  </div>
</template>
