<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from "vue";
import {
  all,
  current as e,
  ui,
  place,
  select,
  get,
  boundary,
  touch,
} from "../store";
import { prefs, t } from "../preferences";
import { uid, type Item } from "../types";
import { placementMenu } from "../menus";
import { command as c, showMenu } from "../contextMenu";
import Media from "./Media.vue";
defineProps<{ unit: string }>();
const isUi = computed(() => e.value?.kind === "UI");
const tools = computed(() =>
  isUi.value
    ? [
        "Button",
        "Text",
        "Image",
        "Container",
        "Progress",
        "Slider",
        "Checkbox",
        "List",
        "Custom",
      ]
    : [
        "Instance",
        "Zone",
        "Spawn",
        "Trigger",
        "Route",
        "Line",
        "Polygon",
        "Text",
        "Image",
        "Measure",
      ],
);
const tool = ref(tools.value[0]),
  source = ref(""),
  layer = ref("Ground"),
  view = ref("All"),
  preview = ref(false);
const stage = ref<HTMLElement>(),
  zoom = ref(1),
  x = ref(0),
  y = ref(0),
  size = ref("720×480"),
  w = computed(() => Number(size.value.split("×")[0])),
  h = computed(() => Number(size.value.split("×")[1]));
const layers = computed(() => [...new Set(e.value?.items.map((i) => i.layer))]);
let autoFit = true;
function fit() {
  autoFit = true;
  zoom.value = Math.max(
    0.15,
    Math.min(
      (stage.value!.clientWidth - 40) / w.value,
      (stage.value!.clientHeight - 54) / h.value,
    ),
  );
  x.value = (stage.value!.clientWidth - w.value * zoom.value) / 2;
  y.value = (stage.value!.clientHeight - h.value * zoom.value) / 2 + 9;
}
const pointer = ref<number[]>([]);
const ruling = computed(
  () =>
    [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find(
      (v) => v * zoom.value >= 60,
    ) ?? 1000,
);
const ticks = computed(() => {
  const step = ruling.value,
    start = Math.floor(-x.value / zoom.value / step);
  return Array.from(
    {
      length:
        Math.ceil((stage.value?.clientWidth || 2560) / (step * zoom.value)) + 3,
    },
    (_, i) => (start + i) * step,
  );
});
const sizeObserver = new ResizeObserver(() => {
  if (autoFit) fit();
});
onMounted(() => {
  fit();
  sizeObserver.observe(stage.value!);
});
onUnmounted(() => sizeObserver.disconnect());
const point = (ev: MouseEvent) => {
  const r = stage.value!.getBoundingClientRect(),
    z = prefs.scale / 100;
  return [(ev.clientX - r.left) / z, (ev.clientY - r.top) / z];
};
function wheel(ev: WheelEvent) {
  autoFit = false;
  const [a, b] = point(ev),
    next = Math.min(
      5,
      Math.max(0.1, zoom.value * Math.exp(-ev.deltaY * 0.001)),
    );
  x.value = a - ((a - x.value) * next) / zoom.value;
  y.value = b - ((b - y.value) * next) / zoom.value;
  zoom.value = next;
}
function snap(n: number) {
  return prefs.snap ? Math.round(n / prefs.grid) * prefs.grid : Math.round(n);
}
function add(ev?: MouseEvent, id = source.value) {
  if (preview.value) return;
  const def = get(id),
    kind = def?.kind === "Asset" ? "Image" : tool.value;
  if (kind === "Instance" && !def) {
    source.value = all.value.find((v) => v.kind === "Object")?.id || "";
    if (!source.value) return;
    return add(ev, source.value);
  }
  const [a, b] = ev
    ? point(ev)
    : [stage.value!.clientWidth / 2, stage.value!.clientHeight / 2];
  place({
    id: uid(),
    target: def?.id || null,
    kind,
    label: def?.name || kind,
    x: snap((a - x.value) / zoom.value - 60),
    y: snap((b - y.value) / zoom.value - 20),
    w: 120,
    h: ["Route", "Line", "Measure"].includes(kind) ? 4 : 48,
    angle: 0,
    color: def?.color || "#f2cd65",
    layer: layer.value,
    properties: {},
  });
}
let drag:
  { a: number; b: number; x: number; y: number; item?: Item } | undefined;
function down(ev: PointerEvent, item?: Item) {
  if (ev.button !== 0 || (preview.value && item)) return;
  const [a, b] = point(ev);
  boundary();
  ui.item = item?.id || "";
  if (item) prefs.inspector = true;
  drag = { a, b, x: item ? item.x : x.value, y: item ? item.y : y.value, item };
  stage.value!.setPointerCapture(ev.pointerId);
}
function move(ev: PointerEvent) {
  const [mx, my] = point(ev);
  pointer.value = [
    Math.round((mx - x.value) / zoom.value),
    Math.round((my - y.value) / zoom.value),
  ];
  if (!drag) return;
  const [a, b] = point(ev),
    d = drag;
  if (d.item) {
    d.item.x = snap(d.x + (a - d.a) / zoom.value);
    d.item.y = snap(d.y + (b - d.b) / zoom.value);
    touch();
  } else {
    autoFit = false;
    x.value = d.x + a - d.a;
    y.value = d.y + b - d.b;
  }
}
function shift(delta: number) {
  const arr = e.value!.items,
    i = arr.findIndex((i) => i.id === ui.item);
  if (i < 0) return;
  boundary();
  arr.splice(Math.max(i + delta, 0), 0, ...arr.splice(i, 1));
}
let copied: Item | undefined;
function instanceMenu(ev: MouseEvent, item: Item) {
  if (preview.value) return stageMenu(ev);
  placementMenu(ev, item, () => {
    copied = { ...item, properties: { ...item.properties } };
  });
}
function stageMenu(ev: MouseEvent) {
  const addType = (type: string) => {
    tool.value = type;
    add(ev, "");
  };
  const [a, b] = point(ev);
  const sourceItem = copied;
  const entries = preview.value
    ? []
    : [
        ...(sourceItem
          ? [
              c("Paste here", "paste", () =>
                place({
                  ...sourceItem,
                  properties: { ...sourceItem.properties },
                  id: uid(),
                  x: snap((a - x.value) / zoom.value - sourceItem.w / 2),
                  y: snap((b - y.value) / zoom.value - sourceItem.h / 2),
                }),
              ),
            ]
          : []),
        c(
          "Add here",
          "pin",
          () => add(ev),
          tool.value === "Instance" &&
            !get(source.value) &&
            !all.value.some((v) => v.kind === "Object"),
        ),
        ...(isUi.value
          ? ["Button", "Text", "Container"]
          : ["Zone", "Spawn", "Text"]
        ).map((v) => c(v, "plus", () => addType(v))),
        null,
        c(
          "Snap to grid",
          prefs.snap ? "check" : "grid",
          () => (prefs.snap = !prefs.snap),
        ),
      ];
  showMenu(ev, t(isUi.value ? "UI" : "Map"), [
    ...entries,
    c("Fit", "fit", fit),
    ...(isUi.value
      ? [
          c(
            "Preview",
            preview.value ? "check" : "play",
            () => (preview.value = !preview.value),
          ),
        ]
      : []),
  ]);
}
</script>
<template>
  <div class="flexcol canvas">
    <div class="toolbar wrap" v-if="!preview">
      <select v-model="tool">
        <option v-for="v in tools" :value="v">{{ t(v) }}</option></select
      ><select class="grow" v-model="source">
        <option value="">{{ t("Object") }}</option>
        <option
          v-for="v in all.filter(
            (a) => a.id !== e?.id && a.kind !== 'Category',
          )"
          :value="v.id"
        >
          {{ v.name }}
        </option></select
      ><button
        class="soft"
        :disabled="
          tool === 'Instance' &&
          !source &&
          !all.some((v) => v.kind === 'Object')
        "
        @click="add()"
      >
        <Icon name="plus" />{{ t("Add") }}
      </button>
      <span class="grow" /><input
        v-model="layer"
        style="width: 86px"
        title="Layer"
      /><select v-model="view">
        <option value="All">{{ t("All") }}</option>
        <option v-for="v in layers">{{ v }}</option>
      </select>
      <div class="connected order">
        <button :disabled="!ui.item" @click="shift(-1)">↓</button
        ><button :disabled="!ui.item" @click="shift(1)">↑</button>
      </div>
    </div>
    <div
      class="stage grow"
      @contextmenu="stageMenu"
      @pointerleave="pointer = []"
      dir="ltr"
      ref="stage"
      @wheel.prevent="wheel"
      @pointerdown="down($event)"
      @pointermove="move"
      @lostpointercapture="drag = undefined"
      @dblclick.self="add($event)"
      @dragover.prevent
      @drop.prevent="add($event, $event.dataTransfer?.getData('text/ecb'))"
    >
      <div class="ruler" v-if="!preview">
        <span
          v-for="v in ticks"
          :key="v"
          :style="{ left: x + v * zoom + 'px' }"
          :class="{ zero: v === 0 }"
          >{{ v }}</span
        >
      </div>
      <div
        class="plane"
        :class="{ screen: isUi, preview }"
        :style="{
          width: w + 'px',
          height: h + 'px',
          transform: 'translate(' + x + 'px,' + y + 'px) scale(' + zoom + ')',
          '--step': prefs.grid + 'px',
        }"
      >
        <div
          v-for="i in e?.items"
          v-show="view === 'All' || i.layer === view"
          :key="i.id"
          class="placement"
          @contextmenu="instanceMenu($event, i)"
          :class="[i.kind, { chosen: ui.item === i.id && !preview }]"
          :style="{
            left: i.x + 'px',
            top: i.y + 'px',
            width: i.w + 'px',
            height: i.h + 'px',
            transform: 'rotate(' + i.angle + 'deg)',
            '--ink': i.color,
          }"
          @pointerdown.stop="down($event, i)"
          @click="
            preview &&
            i.target &&
            get(i.target)?.kind === 'UI' &&
            select(i.target)
          "
        >
          <Media
            v-if="i.kind === 'Image' && get(i.target)?.kind === 'Asset'"
            :asset="get(i.target)!"
            thumb
          />
          <template v-else-if="i.kind === 'Measure'"
            ><small>{{ i.w }} {{ unit }}</small></template
          >
          <input
            v-else-if="i.kind === 'Slider'"
            type="range"
            :disabled="!preview"
          /><template
            v-else-if="!['Line', 'Route', 'Progress'].includes(i.kind)"
            ><input
              type="checkbox"
              v-if="i.kind === 'Checkbox'"
              :disabled="!preview"
            /><Icon
              v-if="!isUi && i.target"
              :name="get(i.target)?.kind || 'warn'"
            />{{ i.label }}</template
          >
        </div>
      </div>
    </div>
    <div class="toolbar wrap">
      <button @click="fit">
        {{ Math.round(zoom * 100) }}% · {{ t("Fit") }}</button
      ><select v-if="isUi" v-model="size" @change="fit">
        <option v-for="s in ['720×480', '1920×1080', '1280×720', '390×844']">
          {{ s }}
        </option></select
      ><button
        v-if="isUi"
        :class="{ active: preview }"
        @click="preview = !preview"
      >
        {{ t("Preview") }}</button
      ><span class="grow" /><small v-if="pointer.length" class="xy" dir="ltr"
        >X {{ pointer[0] }} &nbsp; Y {{ pointer[1] }} &nbsp;
        {{ isUi ? "px" : unit }}</small
      ><button
        :class="{ active: prefs.snap }"
        @click="prefs.snap = !prefs.snap"
      >
        {{ t("Snap") }}</button
      ><select v-model="prefs.grid">
        <option v-for="v in [1, 5, 10, 20, 32, 50, 100]" :value="v">
          {{ v }} {{ isUi ? "px" : unit }}
        </option>
      </select>
    </div>
  </div>
</template>
