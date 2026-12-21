<script setup lang="ts">
import { watch, ref, nextTick, onMounted, onBeforeUnmount } from "vue";
import {
  context,
  command,
  showMenu,
  dismiss,
  controlMenu,
  clipboard,
  type Command,
} from "../contextMenu";
import {
  ui,
  project,
  settings,
  fail,
  save,
  task,
  canUndo,
  undo,
  canRedo,
  redo,
  create,
} from "../store";
const root = ref<HTMLElement>(),
  x = ref(0),
  y = ref(0),
  index = ref(-1);
watch(context, async (value) => {
  index.value = -1;
  if (!value) return;
  await nextTick();
  const el = root.value;
  if (!el || context.value !== value) return;
  const scale = parseFloat(document.documentElement.style.zoom) || 1;
  x.value = Math.max(
    5,
    Math.min(value.x / scale, (innerWidth - 6) / scale - el.offsetWidth),
  );
  y.value = Math.max(
    5,
    Math.min(value.y / scale, (innerHeight - 6) / scale - el.offsetHeight),
  );
  el.scrollTop = 0;
});
async function run(item: Command) {
  if (item.disabled) return;
  dismiss();
  try {
    await item.run();
  } catch (e) {
    fail(e);
  }
}
function keyboard(ev: KeyboardEvent) {
  const m = context.value;
  if (!m) return;
  ev.stopImmediatePropagation();
  ev.preventDefault();
  if (ev.key === "Escape" || ev.key === "Tab") {
    dismiss();
    return;
  }
  if (ev.key === "Enter" || ev.key === " ") {
    const row = m.items[index.value];
    if (row) run(row);
    return;
  }
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(ev.key)) return;
  const step = ["ArrowUp", "End"].includes(ev.key) ? -1 : 1;
  const n = m.items.length;
  let i =
    ev.key === "Home"
      ? -1
      : ev.key === "End" || (index.value < 0 && step < 0)
        ? 0
        : index.value;
  for (let k = 0; k < n; k++) {
    i = (i + n + step) % n;
    const row = m.items[i];
    if (row && !row.disabled) {
      index.value = i;
      root.value
        ?.querySelector<HTMLElement>('[data-row="' + i + '"]')
        ?.scrollIntoView({ block: "nearest" });
      break;
    }
  }
}
function outside(ev: PointerEvent) {
  if (!root.value?.contains(ev.target as Node)) dismiss();
}
function fallback(ev: MouseEvent) {
  if (ev.defaultPrevented) return;
  ev.preventDefault();
  const el = ev.target as Element;
  const text = window.getSelection()?.toString();
  if (text) {
    showMenu(ev, "", [
      command("Copy", "copy", () => clipboard(text), false, "Ctrl C"),
    ]);
    return;
  }
  if (ui.error || ui.dialog) {
    const box = el.closest(".shade");
    showMenu(ev, box?.querySelector("h2")?.textContent || "ECB", [
      ...(ui.error
        ? [command("Copy message", "copy", () => clipboard(ui.error))]
        : []),
      command(
        "Close",
        "close",
        () => {
          if (ui.error) ui.error = "";
          else ui.dialog = "";
        },
        false,
        "Esc",
      ),
    ]);
    return;
  }
  if (!project.value) {
    showMenu(ev, "Energy Concept Builder", [
      command("Settings", "settings", () => settings()),
    ]);
    return;
  }
  showMenu(ev, project.value.meta.name, [
    command("New object", "plus", () => create("Object")),
    command("New category", "Category", () => create("Category")),
    null,
    command("Undo", "undo", undo, !canUndo.value, "Ctrl Z"),
    command("Redo", "redo", redo, !canRedo.value, "Ctrl Y"),
    command("Save", "save", () => task(save), false, "Ctrl S"),
    command("Export", "export", () => (ui.dialog = "export")),
    null,
    command("Workspace", "leftPanel", () => settings("Workspace")),
    command("Settings", "settings", () => settings()),
  ]);
}
const listen = (on: boolean) => {
  const method = on ? "addEventListener" : "removeEventListener";
  window[method]("keydown", keyboard as EventListener, true);
  window[method]("pointerdown", outside as EventListener, true);
  window[method]("contextmenu", controlMenu as EventListener, true);
  window[method]("contextmenu", fallback as EventListener);
  window[method]("blur", dismiss);
  window[method]("resize", dismiss);
};
onMounted(() => listen(true));
onBeforeUnmount(() => listen(false));
watch(() => [ui.dialog, ui.error, ui.busy], dismiss);
</script>
<template>
  <Teleport to="body"
    ><div
      v-if="context"
      ref="root"
      role="menu"
      :aria-label="context.title"
      class="ctx"
      :style="{ left: x + 'px', top: y + 'px' }"
      @pointerdown.prevent
      @contextmenu.prevent
    >
      <div class="caption clip" v-if="context.title">{{ context.title }}</div>
      <template v-for="(item, i) in context.items" :key="i"
        ><hr v-if="!item" />
        <button
          v-else
          role="menuitem"
          :data-row="i"
          :disabled="item.disabled"
          :class="{ danger: item.danger, focused: i === index }"
          @pointermove="index = i"
          @click="run(item)"
        >
          <Icon v-if="item.icon" :name="item.icon" :size="16" /><span
            v-else
          /><span class="clip">{{ item.label }}</span
          ><kbd v-if="item.shortcut">{{ item.shortcut }}</kbd>
        </button></template
      >
    </div></Teleport
  >
</template>
<style scoped>
.ctx {
  position: fixed;
  z-index: 1000;
  width: max-content;
  min-width: 215px;
  max-width: min(360px, 95%);
  max-height: calc(100% - 14px);
  overflow: auto;
  overscroll-behavior: contain;
  padding: 6px;
  border-radius: 18px;
  background: color-mix(in srgb, var(--panel) 94%, transparent);
  backdrop-filter: blur(var(--blur)) saturate(135%);
  border: 1px solid var(--stroke);
  box-shadow:
    0 14px 38px #0007,
    var(--rim);
  animation: show 0.13s var(--ease);
  user-select: none;
}
.ctx .caption {
  padding: 5px 10px 8px;
  color: var(--muted);
  font-size: 0.79rem;
  max-width: 310px;
}
.ctx button[role="menuitem"] {
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr) auto;
  width: 100%;
  font-size: 0.92rem;
  text-align: start;
  gap: 10px;
  min-height: 30px;
  border-radius: 9px;
  background: transparent;
  padding: 5px 10px;
  font-weight: 450;
}
.ctx button[role="menuitem"]:is(.focused, :hover):not(:disabled) {
  background: var(--hover);
}
.ctx button.focused svg {
  color: var(--accent);
}
.ctx kbd {
  font: inherit;
  font-size: 0.78rem;
  color: var(--muted);
  margin-inline-start: 12px;
}
hr {
  border: none;
  border-top: 1px solid var(--line);
  margin: 4px 6px;
}
</style>
