<script setup lang="ts">
import { computed, ref, nextTick } from "vue";
import MarkdownIt from "markdown-it";
import { targets, target, select } from "../store";
import { command as c, showMenu, clipboard } from "../contextMenu";
import { t } from "../preferences";
const value = defineModel<string>({ required: true });
defineProps<{ small?: boolean }>();
const el = ref<HTMLTextAreaElement>(),
  pos = ref(-1),
  q = ref("");
const md = new MarkdownIt({ html: false, linkify: false, breaks: true });
md.disable(["link", "image", "autolink"]);
const labels = ref<Record<string, string>>(Object.create(null));
const counts = computed(() => {
  const m = new Map<string, number>();
  for (const x of targets.value) {
    const n = x.label.replace(/[\[\]]/g, "");
    m.set(n, (m.get(n) || 0) + 1);
  }
  return m;
});
const shown = computed(() =>
  value.value.replace(
    /\[\[([\da-f-]{36})\]\]/g,
    (_, id) => "[" + label(id) + "]",
  ),
);
function label(id: string) {
  const name = (target(id)?.label || "⚠ " + id).replace(/[\[\]]/g, "");
  return (counts.value.get(name) || 0) > 1
    ? name + " · " + id.slice(0, 8)
    : name;
}
function update() {
  const area = el.value!,
    caret = area.selectionStart;
  const before = area.value.slice(0, caret),
    m = before.match(/@([^@\n\[\]]*)$/);
  pos.value = m ? before.lastIndexOf("@") : -1;
  q.value = m?.[1] || "";
  const refs = new Map(targets.value.map((x) => [label(x.id), x.id]));
  value.value = area.value.replace(/\[([^\[\]\n]+)\]/g, (s, n) => {
    const id =
      refs.get(n) || labels.value[n] || (n.startsWith("⚠ ") ? n.slice(2) : "");
    return id ? "[[" + id + "]]" : s;
  });
}
const matches = computed(() =>
  targets.value
    .filter((x) => x.label.toLowerCase().includes(q.value.toLowerCase()))
    .slice(0, 30),
);
async function insert(id: string) {
  const area = el.value!,
    n = label(id);
  labels.value[n] = id;
  area.setRangeText("[" + n + "] ", pos.value, area.selectionStart, "end");
  const end = area.selectionStart;
  update();
  await nextTick();
  area.focus();
  area.setSelectionRange(end, end);
}
function key(e: KeyboardEvent) {
  if (e.key === "Escape") pos.value = -1;
  if (e.key === "Enter" && pos.value >= 0 && matches.value[0]) {
    e.preventDefault();
    insert(matches.value[0].id);
  }
}
const escape = md.utils.escapeHtml;
const rendered = computed(() =>
  md.render(value.value).replace(/\[\[([a-f0-9-]{36})\]\]/g, (_, id) => {
    const x = target(id);
    return x
      ? '<button class="link" data-id="' +
          id +
          '" title="' +
          escape(x.hint) +
          '">' +
          escape(x.label) +
          "</button>"
      : '<span class="danger">⚠ ' + id + "</span>";
  }),
);
function follow(e: MouseEvent) {
  const id = (e.target as HTMLElement).dataset.id;
  if (id) select(id);
}
function menu(ev: MouseEvent) {
  const id = (ev.target as HTMLElement).closest<HTMLElement>("[data-id]")
    ?.dataset.id;
  const selected = window.getSelection()?.toString();
  showMenu(ev, id ? target(id)?.label || t("Description") : t("Description"), [
    ...(id
      ? [
          c("Open", "go", () => select(id)),
          c("Copy link", "link", () => clipboard("[[" + id + "]]")),
        ]
      : []),
    c("Copy", "copy", () => clipboard(selected || shown.value)),
    c("Edit text", "edit", () => el.value?.focus()),
  ]);
}
</script>
<template>
  <div class="description">
    <textarea
      ref="el"
      :rows="small ? 2 : 6"
      :value="shown"
      :placeholder="t('Description') + ' · Markdown  /  @' + t('Object')"
      @input="update"
      @keydown="key"
      @blur="pos = -1"
    />
    <div class="popup suggestions" v-if="pos >= 0 && matches.length">
      <button v-for="v in matches" @mousedown.prevent="insert(v.id)">
        {{ v.label }}
      </button>
    </div>
    <div
      class="prose"
      @contextmenu="menu"
      v-if="value && (!small || value.includes('[['))"
      @click="follow"
      v-html="rendered"
    />
  </div>
</template>
