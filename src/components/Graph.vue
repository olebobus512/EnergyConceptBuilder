<script setup lang="ts">
import { computed, ref, reactive } from "vue";
import { analysis, all, target, select, ui, project } from "../store";
import { command as c, showMenu, clipboard } from "../contextMenu";
import { prefs, t } from "../preferences";
const filter = ref(""),
  end = ref(""),
  zoom = ref(1),
  fields = ref(false);
const key = "graph:" + project.value?.meta.id;
const coords = reactive<Record<string, { x: number; y: number }>>(
  JSON.parse(localStorage.getItem(key) || "{}"),
);
const nodes = computed(() =>
  all.value
    .flatMap((e) => [
      { id: e.id, name: e.name, color: e.color },
      ...(fields.value
        ? [...e.fields, ...e.rules].map((f) => ({
            id: f.id,
            name: f.name,
            color: "#85c1bd",
          }))
        : []),
    ])
    .map((n, i) => ({
      ...n,
      ...(coords[n.id] || {
        x: 25 + (i % 4) * 202,
        y: 32 + Math.floor(i / 4) * 119 + (i % 2) * 24,
      }),
    })),
);
const edges = computed(() =>
  analysis.value.edges
    .filter((l) => !filter.value || l.kind === filter.value)
    .map((l) => ({
      a: nodes.value.find((x) => x.id === l.from),
      b: nodes.value.find(
        (x) => x.id === (fields.value ? l.to : target(l.to)?.owner),
      ),
      kind: l.kind,
    }))
    .filter((l) => l.a && l.b),
);
const path = computed(() => {
  if (!end.value) return [];
  const queue = [[ui.active]],
    seen = new Set([ui.active]);
  for (const p of queue) {
    if (p.at(-1) === end.value) return p;
    for (const l of edges.value) {
      if (l.a!.id === p.at(-1) && !seen.has(l.b!.id)) {
        seen.add(l.b!.id);
        queue.push([...p, l.b!.id]);
      }
    }
  }
  return [];
});
let drag: { id: string; x: number; y: number } | undefined;
function move(ev: PointerEvent) {
  if (!drag) return;
  const n = nodes.value.find((v) => v.id === drag!.id)!;
  const scale = (zoom.value * prefs.scale) / 100;
  coords[n.id] = {
    x: Math.max(0, n.x + (ev.clientX - drag.x) / scale),
    y: Math.max(0, n.y + (ev.clientY - drag.y) / scale),
  };
  drag.x = ev.clientX;
  drag.y = ev.clientY;
}
function finish() {
  drag = undefined;
  localStorage.setItem(key, JSON.stringify(coords));
}
function graphMenu(ev: MouseEvent, id?: string) {
  showMenu(ev, id ? target(id)?.label || t("Graph") : t("Graph"), [
    ...(id
      ? [
          c("Open", "go", () => select(id)),
          c("Copy link", "link", () => clipboard("[[" + id + "]]")),
          c("Find path", "Graph", () => (end.value = target(id)?.owner || id)),
          null,
        ]
      : []),
    c(
      fields.value ? "Hide fields" : "Show fields",
      "list",
      () => (fields.value = !fields.value),
    ),
    c("Auto layout", "reset", () => {
      Object.keys(coords).forEach((k) => delete coords[k]);
      finish();
    }),
    c("Reset zoom", "fit", () => (zoom.value = 1)),
    c("Clear filter", "close", () => {
      filter.value = "";
      end.value = "";
    }),
  ]);
}
</script>
<template>
  <div class="flexcol canvas" @contextmenu="graphMenu($event)">
    <div class="toolbar wrap">
      <select v-model="filter">
        <option value="">{{ t("All") }}</option>
        <option v-for="v in new Set(analysis.edges.map((e) => e.kind))">
          {{ v }}
        </option></select
      ><select v-model="end">
        <option value="">Path →</option>
        <option v-for="e in all" :value="e.id">{{ e.name }}</option></select
      ><small v-if="end">{{ path.length ? path.length - 1 : "∅" }}</small
      ><button :class="{ active: fields }" @click="fields = !fields">
        Fields</button
      ><button
        @click="
          Object.keys(coords).forEach((k) => delete coords[k]);
          finish();
        "
      >
        Auto</button
      ><input type="range" min=".3" max="2" step=".1" v-model.number="zoom" />
    </div>
    <div class="scroll dots" dir="ltr">
      <svg
        :width="zoom * Math.max(...nodes.map((n) => n.x + 190))"
        :height="zoom * Math.max(...nodes.map((n) => n.y + 90))"
        @pointermove="move"
        @pointerup="finish"
        @pointercancel="finish"
      >
        <defs>
          <marker
            id="arr"
            markerWidth="7"
            markerHeight="7"
            refX="6"
            refY="3"
            orient="auto"
          >
            <path d="M0 0L6 3 0 6" fill="var(--accent)" />
          </marker>
        </defs>
        <g :transform="'scale(' + zoom + ')'">
          <g
            v-for="{ a, b, kind } in edges"
            :opacity="
              path.length
                ? path.includes(a!.id) && path.includes(b!.id)
                  ? 1
                  : 0.1
                : 0.72
            "
          >
            <title>{{ kind }}</title>
            <path
              :d="
                'M' +
                (a!.x + 72) +
                ' ' +
                (a!.y + 42) +
                'C' +
                (a!.x + 72) +
                ' ' +
                (a!.y + 107) +
                ' ' +
                (b!.x + 72) +
                ' ' +
                (b!.y - 62) +
                ' ' +
                (b!.x + 72) +
                ' ' +
                b!.y
              "
              fill="none"
              stroke="var(--accent)"
              marker-end="url(#arr)"
            />
          </g>
          <g
            v-for="n in nodes"
            :key="n.id"
            :transform="'translate(' + n.x + ' ' + n.y + ')'"
            @contextmenu="graphMenu($event, n.id)"
            @pointerdown.left="
              drag = { id: n.id, x: $event.clientX, y: $event.clientY };
              ($event.currentTarget as Element).setPointerCapture(
                $event.pointerId,
              );
            "
            @dblclick="select(n.id)"
            style="cursor: move"
          >
            <rect
              width="144"
              height="42"
              rx="12"
              fill="var(--bar)"
              :stroke="n.id === ui.active ? 'var(--accent)' : 'var(--line)'"
            />
            <circle cx="14" cy="21" r="4" :fill="n.color" />
            <text x="25" y="26" font-size="13" fill="var(--text)">
              {{ n.name.slice(0, 16) }}
            </text>
          </g>
        </g>
      </svg>
    </div>
  </div>
</template>
