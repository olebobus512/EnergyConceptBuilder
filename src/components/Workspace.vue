<script setup lang="ts">
import { computed, ref, nextTick, onMounted, onUnmounted } from "vue";
import {
  ui,
  settings,
  project,
  current as e,
  all,
  select,
  get,
  undo,
  redo,
  canUndo,
  canRedo,
  task,
  save,
  analyze,
  create,
  copy,
  paste,
  hasCopy,
  boundary,
  dirty,
  importFiles,
  highlight,
  closeTab,
  panel,
  touch,
} from "../store";
import { prefs as p, t } from "../preferences";
import ConsolePane from "./ConsolePane.vue";
import { tabMenu, entityMenu, treeActions } from "../menus";
import { command as c, showMenu, clipboard } from "../contextMenu";
import Tree from "./Tree.vue";
import Inspector from "./Inspector.vue";
import Overview from "./Overview.vue";
import Browser from "./Browser.vue";
import Graph from "./Graph.vue";
import Stage from "./Stage.vue";
import Logic from "./Logic.vue";
import Media from "./Media.vue";
import Description from "./Description.vue";
import Formal from "./Formal.vue";
import Actions from "./Actions.vue";
const menu = ref(""),
  modes = computed(() => [
    "Object",
    "Document",
    ...(["Map", "UI", "Asset"].includes(e.value?.kind || "")
      ? [e.value!.kind]
      : []),
    "Logic",
    "Graph",
    "Rattle",
  ]);
function edited(ev: Event) {
  const el = ev.target as HTMLElement;
  if (
    el.closest(
      ".sheet,#General,.field,#Status,.description,.panel:last-child .stack",
    ) &&
    !el.closest(".dock,.toolbar,.inset")
  )
    touch();
}
function home() {
  task(async () => {
    await save();
    if (!dirty.value) {
      project.value = undefined;
      ui.path = "";
      ui.editor = "Object";
    }
  });
}
function search() {
  p.tree = true;
  nextTick(() =>
    document.querySelector<HTMLInputElement>(".inset input")?.focus(),
  );
}
function rename() {
  ui.item = "";
  highlight("General");
  setTimeout(
    () =>
      document.querySelector<HTMLInputElement>("#General input.grow")?.select(),
    90,
  );
}
function validate() {
  analyze();
  panel("Problems");
}
function toggle(k: "tree" | "inspector" | "browser") {
  p[k] = !p[k];
}
type Action = [string, () => void, boolean?];
const menus = computed<Record<string, Action[]>>(() => ({
  File: [
    ["Project Manager", home, ui.checking],
    ["Save", () => task(save)],
    ["Import", () => task(importFiles)],
    ["Export", () => (ui.dialog = "export")],
    [
      "Discard changes",
      () => (ui.dialog = "discard"),
      !dirty.value || ui.checking,
    ],
    ["Settings", () => (ui.dialog = "settings")],
  ],
  Edit: [
    ["Undo", undo, !canUndo.value],
    ["Redo", redo, !canRedo.value],
    ["Copy", copy, !e.value],
    ["Paste", () => paste(), !hasCopy.value],
    ["Search", search],
  ],
  View: [
    ["Objects", () => toggle("tree")],
    ["Inspector", () => toggle("inspector")],
    ["Content", () => toggle("browser")],
  ],
  Project: [
    ["General", () => (ui.dialog = "meta")],
    ["Validate", validate],
    ["History", () => highlight("History"), !e.value],
    ["Map", () => create("Map")],
    ["UI", () => create("UI")],
  ],
  Object: [
    ["Create", () => create("Object")],
    ["Category", () => create("Category")],
    ["Rename", rename, !e.value],
    [
      "Duplicate",
      () => {
        copy();
        paste();
      },
      !e.value,
    ],
    ["Delete", () => (ui.dialog = "delete"), !ui.selected.length],
  ],
  Tools: [
    ["Graph", () => (ui.editor = "Graph"), !e.value],
    ["Logic", () => (ui.editor = "Logic"), !e.value],
    ["Rattle", () => (ui.editor = "Rattle"), !e.value],
  ],
  Team: [
    ["Owner", () => highlight("Status"), !e.value],
    ["Comments", () => highlight("Comments"), !e.value],
  ],
  AI: [["AI Context Exporter", () => (ui.dialog = "export")]],
  Window: ["Content", "Output", "Problems", "Verification"].map(
    (a) => [a, () => panel(a)] as Action,
  ),
  Help: [
    ["Settings", () => (ui.dialog = "settings")],
    ["Project Manager", home, ui.checking],
  ],
}));
function key(ev: KeyboardEvent) {
  if (ui.dialog || ui.busy) return;
  if (ev.key === "Escape") {
    menu.value = "";
    ui.item = "";
    return;
  }
  const input = (ev.target as HTMLElement).matches("input,textarea,select");
  const k = ev.code;
  if (ev.ctrlKey && k === "KeyS") task(save);
  else if (ev.ctrlKey && k === "KeyK") search();
  else if (ev.ctrlKey && k === "KeyZ") ev.shiftKey ? redo() : undo();
  else if (ev.ctrlKey && k === "KeyY") redo();
  else if (input) return;
  else if (ev.ctrlKey && k === "KeyD") {
    copy();
    paste();
  } else if (ev.ctrlKey && k === "KeyC") copy();
  else if (ev.ctrlKey && k === "KeyV") paste();
  else if (k === "F2") rename();
  else if (k === "Delete" && ui.item && e.value) {
    e.value.items = e.value.items.filter((i) => i.id !== ui.item);
    ui.item = "";
  } else if (k === "Delete" && ui.selected.length) ui.dialog = "delete";
  else return;
  ev.preventDefault();
}
onMounted(() => window.addEventListener("keydown", key));
onUnmounted(() => window.removeEventListener("keydown", key));
function workspaceMenu(ev: MouseEvent) {
  menu.value = "";
  showMenu(ev, t("Workspace"), [
    c("Objects", p.tree ? "check" : "leftPanel", () => toggle("tree")),
    c("Inspector", p.inspector ? "check" : "rightPanel", () =>
      toggle("inspector"),
    ),
    c("Content", p.browser ? "check" : "bottomPanel", () => toggle("browser")),
    c("Log", p.console && p.browser ? "check" : "history", () => {
      p.console = !p.console || !p.browser;
      p.browser = true;
    }),
    null,
    c("Appearance", "palette", () => settings("Appearance")),
    c("Workspace", "tune", () => settings("Workspace")),
    c("Settings", "settings", () => settings()),
  ]);
}
function footerMenu(ev: MouseEvent) {
  showMenu(ev, project.value!.meta.name, [
    c("Project", "edit", () => (ui.dialog = "meta")),
    c("Copy path", "copy", () => clipboard(ui.path)),
    c("Save", "save", () => task(save), false, "Ctrl S"),
    c("Project Manager", "back", home, ui.checking),
  ]);
}
function resize(
  ev: PointerEvent,
  k: "left" | "right" | "bottom" | "consoleWidth",
) {
  if (ev.button !== 0) return;
  const start = p[k],
    x = ev.clientX,
    y = ev.clientY;
  const move = (v: PointerEvent) => {
    const d =
      k === "bottom"
        ? y - v.clientY
        : (v.clientX - x) *
          (k === "left" ? 1 : -1) *
          (document.dir === "rtl" ? -1 : 1);
    p[k] = Math.max(
      k === "bottom" ? 100 : 190,
      Math.min(
        k === "bottom" ? innerHeight * 0.45 : innerWidth * 0.32,
        start + (d * 100) / p.scale,
      ),
    );
  };
  window.addEventListener("pointermove", move);
  window.addEventListener(
    "pointerup",
    () => window.removeEventListener("pointermove", move),
    { once: true },
  );
}
</script>
<template>
  <div
    v-if="project"
    class="workspace flexcol"
    @input="edited"
    @pointerdown="boundary"
  >
    <header class="row menuBar" @contextmenu="workspaceMenu" @pointerdown.stop>
      <div class="studio-brand">
        <img src="/mark.svg" width="24" /><strong
          >Energy Concept Builder</strong
        >
      </div>
      <div class="menuRoot" v-for="(items, k) in menus">
        <button
          class="ghost"
          :class="{ active: menu === k }"
          @click="menu = menu === k ? '' : String(k)"
          @mouseenter="menu && (menu = String(k))"
        >
          {{ t(String(k)) }}
        </button>
        <div v-if="menu === k" class="popup">
          <button
            v-for="[s, f, disabled] in items"
            :disabled="disabled"
            @click="
              menu = '';
              f();
            "
          >
            {{ t(s) }}
          </button>
        </div>
      </div>
      <button class="projectChip" @click="ui.dialog = 'meta'">
        <Icon name="open" :size="15" /><span class="clip"
          >{{ project.meta.name }}{{ dirty ? " •" : "" }}</span
        ></button
      ><span class="grow" /><button
        class="ghost"
        @click="ui.dialog = 'settings'"
      >
        <Icon name="settings" />
      </button>
    </header>
    <div
      v-if="menu"
      @contextmenu="workspaceMenu"
      class="dismiss"
      @pointerdown="menu = ''"
    />
    <div class="toolbar top" @contextmenu="workspaceMenu">
      <div class="connected">
        <button :title="t('Undo')" :disabled="!canUndo" @click="undo">
          <Icon name="undo" /></button
        ><button :title="t('Redo')" :disabled="!canRedo" @click="redo">
          <Icon name="redo" /></button
        ><button :title="t('Save')" @click="task(save)">
          <Icon name="save" />
        </button>
      </div>
      <span class="separator" /><button class="searchChip" @click="search">
        <Icon name="search" :size="16" /><span>{{ t("Search") }}</span
        ><kbd>Ctrl K</kbd></button
      ><span class="separator" />
      <div class="connected modes" v-if="e">
        <button
          v-for="m in modes"
          :class="{ active: ui.editor === m }"
          :title="t(m)"
          @click="
            ui.editor = m;
            ui.item = '';
          "
        >
          <Icon :name="m" /><span v-if="ui.editor === m">{{ t(m) }}</span>
        </button>
      </div>
      <span class="separator" />
      <div class="connected panes">
        <button
          v-for="(k, i) in ['tree', 'browser', 'inspector'] as const"
          :title="t(['Objects', 'Content', 'Inspector'][i])"
          :aria-pressed="p[k]"
          @click="toggle(k)"
        >
          <Icon :name="['leftPanel', 'bottomPanel', 'rightPanel'][i]" />
        </button>
      </div>
      <span class="grow" />
      <div class="connected checks">
        <button @click="validate">
          <Icon name="validate" />{{ t("Validate") }}
        </button>
        <button
          :class="{ active: p.console && p.browser }"
          @click="
            p.console = !p.console || !p.browser;
            p.browser = true;
          "
        >
          <Icon name="history" />{{ t("Log") }}
        </button>
      </div>
      <button
        class="primary"
        :title="t('AI Context Exporter')"
        @click="ui.dialog = 'export'"
      >
        <Icon name="export" />{{ t("Export") }}
      </button>
    </div>
    <div class="main grow panel">
      <Tree v-if="p.tree" :style="{ width: p.left + 'px' }" />
      <div class="split" v-if="p.tree" @pointerdown="resize($event, 'left')" />
      <div class="flexcol grow">
        <div
          class="panel flexcol grow"
          @contextmenu="
            e
              ? entityMenu($event, e)
              : showMenu($event, t('Create'), treeActions(null))
          "
        >
          <div
            class="tabs row"
            @contextmenu="showMenu($event, t('New tab'), treeActions(null))"
          >
            <div
              v-for="id in ui.tabs"
              :class="{ active: id === ui.active }"
              class="row tab"
              @contextmenu="tabMenu($event, id)"
              @click="select(id)"
            >
              <Icon :name="get(id)?.kind || 'Object'" /><span class="clip">{{
                get(id)?.name
              }}</span
              ><button class="ghost" @click.stop="closeTab(id)">
                <Icon name="close" :size="14" />
              </button>
            </div>
            <button class="ghost" @click="create('Object')">
              <Icon name="plus" />
            </button>
          </div>
          <template v-if="e"
            ><Stage
              v-if="['Map', 'UI'].includes(ui.editor)"
              :key="e.id"
              :unit="project.meta.units" /><Graph
              v-else-if="ui.editor === 'Graph'" /><Logic
              v-else-if="ui.editor === 'Logic'" /><Media
              v-else-if="ui.editor === 'Asset'"
              :asset="e"
              :key="e.id" /><Formal
              v-else-if="ui.editor === 'Rattle'" /><Overview
              v-else-if="ui.editor === 'Object'" />
            <div v-else class="sheet scroll">
              <h2>{{ e.name }}</h2>
              <Description v-model="e.description" /></div
          ></template>
          <div v-else class="empty grow dots">
            <Icon name="Object" :size="40" /><button
              class="primary"
              @click="create('Object')"
            >
              <Icon name="plus" />{{ t("Create") }}
            </button>
          </div>
        </div>
      </div>
      <div
        class="split"
        v-if="p.inspector"
        @pointerdown="resize($event, 'right')"
      />
      <Inspector v-if="p.inspector" :style="{ width: p.right + 'px' }" />
    </div>
    <div
      v-if="p.browser"
      class="split horizontal"
      @pointerdown="resize($event, 'bottom')"
    />
    <div
      class="lower row"
      v-if="p.browser"
      :style="{ height: p.bottom + 'px' }"
    >
      <Browser class="grow" />
      <div
        v-if="p.console"
        class="split"
        @pointerdown="resize($event, 'consoleWidth')"
      />
      <ConsolePane v-if="p.console" :style="{ width: p.consoleWidth + 'px' }" />
    </div>
    <footer class="row" @contextmenu="footerMenu">
      <button class="ghost" :disabled="ui.checking" @click="home">
        <Icon name="back" :size="14" /> {{ t("Project Manager") }}</button
      ><span
        >{{ project.meta.engine }} {{ project.meta.version }} ·
        {{ project.meta.dimension }} · {{ project.meta.units }}</span
      ><span class="grow" /><span>{{ t(dirty ? "Unsaved" : "Saved") }}</span
      ><Icon :name="dirty ? 'edit' : 'check'" :size="14" />
    </footer>
    <Actions
      v-if="
        ['meta', 'export', 'delete', 'create', 'discard'].includes(ui.dialog)
      "
      :key="ui.dialog"
    />
  </div>
</template>
