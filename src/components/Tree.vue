<script setup lang="ts">
import { computed, ref } from "vue";
import { all, ui, analysis, create, select, reparent, get } from "../store";
import { entityMenu, treeActions } from "../menus";
import { command as c, showMenu } from "../contextMenu";
import { prefs, t } from "../preferences";
import type { Entity } from "../types";
const folded = ref(new Set<string>()),
  only = ref(false);
const rows = computed(() => {
  const q = ui.search.toLowerCase(),
    out: { e: Entity; d: number }[] = [];
  const by = new Map<string | null, Entity[]>();
  for (const e of all.value) {
    if (!by.has(e.parent)) by.set(e.parent, []);
    by.get(e.parent)!.push(e);
  }
  if (q || only.value)
    return all.value
      .filter(
        (e) =>
          (!only.value || e.star) &&
          [
            e.name,
            e.kind,
            e.description,
            e.status,
            e.owner,
            ...e.fields.map((f) => f.name),
          ]
            .join(" ")
            .toLowerCase()
            .includes(q),
      )
      .map((e) => ({ e, d: 0 }));
  const stack = (by.get(null) || []).map((e) => ({ e, d: 0 })).reverse();
  while (stack.length) {
    const r = stack.pop()!;
    out.push(r);
    if (!folded.value.has(r.e.id))
      stack.push(
        ...(by.get(r.e.id) || []).map((e) => ({ e, d: r.d + 1 })).reverse(),
      );
  }
  return out;
});
function pick(e: Entity, ev: MouseEvent) {
  if (ev.ctrlKey) {
    ui.selected = ui.selected.includes(e.id)
      ? ui.selected.filter((i) => i !== e.id)
      : [...ui.selected, e.id];
  } else select(e.id);
}
function context(e: Entity, ev: MouseEvent) {
  entityMenu(
    ev,
    e,
    e.kind === "Category"
      ? [
          c(folded.value.has(e.id) ? "Expand" : "Collapse", "Category", () =>
            folded.value.has(e.id)
              ? folded.value.delete(e.id)
              : folded.value.add(e.id),
          ),
        ]
      : [],
    true,
  );
}
function background(ev: MouseEvent) {
  showMenu(ev, t("Objects"), [
    ...treeActions(null),
    null,
    c("Expand all", "expand", () => folded.value.clear()),
    c(
      "Collapse all",
      "collapse",
      () =>
        (folded.value = new Set(
          all.value.filter((e) => e.kind === "Category").map((e) => e.id),
        )),
    ),
    c("Close panel", "hide", () => (prefs.tree = false)),
  ]);
}
function drag(e: Entity, ev: DragEvent) {
  if (!ui.selected.includes(e.id)) ui.selected = [e.id];
  ev.dataTransfer?.setData("text/ecb", e.id);
}
function drop(ev: DragEvent, parent: string | null) {
  if (ev.dataTransfer?.getData("text/ecb")) reparent(ui.selected, parent);
}
function into() {
  const e = get(ui.active);
  return e?.kind === "Category" ? e.id : e?.parent || null;
}
</script>
<template>
  <div class="panel flexcol tree" @contextmenu="background">
    <div class="head">
      {{ t("Objects") }}<small>{{ all.length }}</small
      ><span class="grow" /><button
        class="ghost"
        @click="only = !only"
        :class="{ active: only }"
      >
        <Icon :name="only ? 'star' : 'fav'" /></button
      ><button
        class="ghost"
        :title="t('Category')"
        @click="create('Category', into())"
      >
        <Icon name="Category" /></button
      ><button
        class="soft"
        :title="t('Object')"
        @click="create('Object', into())"
      >
        <Icon name="plus" />
      </button>
    </div>
    <label class="search inset"
      ><Icon name="search" /><input
        v-model="ui.search"
        :placeholder="t('Search') + '   Ctrl K'"
    /></label>
    <div
      class="scroll pad"
      @dragover.prevent
      @drop.prevent="drop($event, null)"
    >
      <button
        v-for="{ e, d } in rows"
        :key="e.id"
        class="treeRow"
        :style="{ paddingInlineStart: 5 + d * 15 + 'px' }"
        :class="{ active: ui.selected.includes(e.id) }"
        draggable="true"
        @dragstart="drag(e, $event)"
        @drop.prevent.stop="
          drop($event, e.kind === 'Category' ? e.id : e.parent)
        "
        @click="pick(e, $event)"
        @contextmenu.prevent="context(e, $event)"
        :title="e.name + ' · ' + e.status"
      >
        <span
          class="twist"
          @click.stop="
            folded.has(e.id) ? folded.delete(e.id) : folded.add(e.id)
          "
          ><Icon
            v-if="e.kind === 'Category'"
            :name="folded.has(e.id) ? 'right' : 'down'"
            :size="15" /></span
        ><Icon
          :name="e.kind"
          :style="{ color: e.color.toLowerCase() === '#f2cd65' ? '' : e.color }"
        /><span class="clip grow">{{ e.name }}</span
        ><Icon v-if="e.star" name="star" :size="13" /><Icon
          v-if="
            analysis.issues.some(
              (x) => x.id === e.id && ['Warning', 'Error'].includes(x.level),
            )
          "
          name="warn"
        /><i class="status" :class="e.status" />
      </button>
    </div>
  </div>
</template>
