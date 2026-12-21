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
import { useDrawing } from "../useDrawing";
import { tools as paintTools, isDrawing, canFill, type Tool } from "../drawing";
import Drawing from "./Drawing.vue";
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
const plane = ref<HTMLElement>();
const art = useDrawing(stage, plane, preview, layer, view, zoom);
const { mode, paint, rubber, points, cursor, active, draft, masks } = art;
const drawings = art.visible;
function pickDrawing(id: string) {
  art.choose("Select");
  ui.item = id;
  if (id) prefs.inspector = true;
}
function doubleClick(ev: MouseEvent) {
  if (active.value) {
    if (mode.value === "Vector" && points.value.length >= 2) art.commit();
  } else if (ev.target === stage.value) add(ev);
}
function drawingMenu(ev: MouseEvent) {
  showMenu(ev, t("Drawing"), [
    ...(mode.value === "Vector"
      ? [
          c(
            "Finish path",
            "check",
            () => art.commit(),
            points.value.length < 2,
            "Enter",
          ),
          c(
            "Close path",
            "Vector",
            () => art.commit(true),
            points.value.length < 3,
          ),
          null,
        ]
      : []),
    ...Object.entries(paintTools).map(([k, key]) =>
      c(
        k,
        k === mode.value ? "check" : k,
        () => art.choose(k as Tool),
        false,
        key,
      ),
    ),
    null,
    c(
      "Snap to grid",
      prefs.snap ? "check" : "grid",
      () => (prefs.snap = !prefs.snap),
    ),
    c("Fit", "fit", fit),
  ]);
}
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
  if (art.pointer.value !== undefined) return;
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
  if (active.value) art.choose("Select");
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
  if (ev.button === 1) {
    item = undefined;
    ev.preventDefault();
  } else if (ev.button !== 0 || (preview.value && item) || art.begin(ev))
    return;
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
  if (!drag) {
    art.update(ev);
    return;
  }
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

function instanceMenu(ev: MouseEvent, item: Item) {
  if (active.value) return drawingMenu(ev);
  if (preview.value) return stageMenu(ev);
  placementMenu(ev, item, () => art.copyItem(item));
}
function stageMenu(ev: MouseEvent) {
  if (active.value) return drawingMenu(ev);
  const addType = (type: string) => {
    tool.value = type;
    add(ev, "");
  };
  const [a, b] = point(ev);
  const sourceItem = art.copied;
  const entries = preview.value
    ? []
    : [
        ...(isUi.value
          ? [
              c("Brush", "Brush", () => art.choose("Brush"), false, "B"),
              c("Vector", "Vector", () => art.choose("Vector"), false, "P"),
              c(
                "Rectangle",
                "Rectangle",
                () => art.choose("Rectangle"),
                false,
                "R",
              ),
              null,
            ]
          : []),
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
      v-if="isUi && !preview"
      class="toolbar paintBar"
      @contextmenu="drawingMenu"
    >
      <div class="connected paintTools">
        <button
          v-for="(hotkey, k) in paintTools"
          :key="k"
          :data-tool="k"
          :aria-label="t(k)"
          :aria-pressed="mode === k"
          :class="{ active: mode === k }"
          :title="t(k) + ' · ' + hotkey"
          @click="art.choose(k)"
        >
          <Icon :name="k" :size="17" />
        </button>
      </div>
      <span class="separator" />
      <strong>{{ t(mode) }}</strong>
      <template v-if="mode === 'Select'">
        <select
          v-if="drawings.length"
          :value="drawings.some((i) => i.id === ui.item) ? ui.item : ''"
          :title="t('Select drawing')"
          @change="pickDrawing(($event.target as HTMLSelectElement).value)"
        >
          <option value="">{{ t("Select drawing") }}</option>
          <option v-for="(i, n) in drawings" :key="i.id" :value="i.id">
            {{ n + 1 }} · {{ i.label }}
          </option>
        </select>
      </template>
      <template v-else-if="mode === 'Eraser'">
        <input
          type="range"
          min="2"
          max="150"
          v-model.number="rubber"
          :aria-label="t('Eraser size')"
        />
        <span>{{ rubber }} px</span><small>{{ t("Drawings only") }}</small>
      </template>
      <template v-else>
        <input
          type="color"
          v-model="paint.color"
          :aria-label="t('Color')"
          :title="t('Color')"
        />
        <input
          type="range"
          min="1"
          max="80"
          v-model.number="paint.size"
          :title="t('Stroke width')"
          :aria-label="t('Stroke width')"
        />
        <span>{{ paint.size }} px</span>
        <button
          v-if="canFill(mode)"
          :class="{ active: paint.filled }"
          @click="paint.filled = !paint.filled"
          :aria-pressed="paint.filled"
          :title="t('Fill')"
        >
          <Icon name="Fill" :size="15" />{{ t("Fill") }}
        </button>
        <template v-if="mode === 'Vector'">
          <button
            class="soft"
            :disabled="points.length < 2"
            @click="art.commit()"
          >
            {{ t("Finish path") }}
          </button>
          <button :disabled="points.length < 3" @click="art.commit(true)">
            {{ t("Close path") }}
          </button>
        </template>
        <small class="hint" v-if="mode === 'Vector'">{{
          t("Click to add points · Enter to finish")
        }}</small>
        <small v-else-if="mode !== 'Brush'" class="hint">{{
          t("Drag to draw · Shift to constrain · Alt to ignore grid")
        }}</small>
      </template>
    </div>
    <div
      class="stage grow"
      tabindex="-1"
      :class="{ drawing: active }"
      @contextmenu="stageMenu"
      @pointerleave="
        pointer = [];
        if (art.pointer.value === undefined) cursor = undefined;
      "
      dir="ltr"
      ref="stage"
      @wheel.prevent="wheel"
      @pointerdown="down($event)"
      @pointermove="move"
      @pointerup="art.end"
      @pointercancel="art.lost"
      @lostpointercapture="
        drag = undefined;
        art.lost($event);
      "
      @dblclick="doubleClick"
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
        ref="plane"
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
          :class="[i.kind, { chosen: ui.item === i.id && !preview && !active }]"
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
          <Drawing
            v-if="isDrawing(i)"
            :item="art.display(i)"
            :cut="masks.get(i.id)"
            :zoom="zoom"
            :edit="ui.item === i.id && !active && !preview"
            @node="(ev, index) => art.node(ev, i, index)"
          />
          <Media
            v-else-if="i.kind === 'Image' && get(i.target)?.kind === 'Asset'"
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
        <div
          v-if="draft"
          class="draft"
          :style="{
            left: draft.x + 'px',
            top: draft.y + 'px',
            width: draft.w + 'px',
            height: draft.h + 'px',
          }"
        >
          <Drawing :item="draft" :zoom="zoom" draft />
        </div>
        <svg v-if="active" class="guides" width="100%" height="100%">
          <template v-if="mode === 'Vector'">
            <circle
              v-for="(p, n) in points"
              :key="n"
              :cx="p[0]"
              :cy="p[1]"
              :r="(n ? 4 : 6) / zoom"
              :stroke-width="1.5 / zoom"
              fill="var(--panel)"
              stroke="var(--accent)"
            />
          </template>
          <circle
            v-if="cursor && (mode === 'Brush' || mode === 'Eraser')"
            :cx="cursor[0]"
            :cy="cursor[1]"
            :r="(mode === 'Brush' ? paint.size : rubber) / 2"
            stroke="white"
            :stroke-width="1 / zoom"
            fill="none"
            style="filter: drop-shadow(0 0 1px #000)"
          />
        </svg>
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
<style scoped>
.paintBar {
  flex-wrap: wrap;
  border-bottom: 1px solid var(--line);
  font-size: 0.83rem;
}
.paintBar small {
  font-size: 0.8rem;
  color: var(--muted);
}
.paintBar strong {
  font-weight: 550;
  margin-inline-end: 5px;
}
.paintBar .hint {
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
  flex: 1;
  min-width: 0;
}
.paintBar select {
  max-width: 155px;
}
.canvas .paintBar .paintTools button {
  padding: 4px 8px;
  min-width: 30px;
  justify-content: center;
}
.canvas .toolbar.paintBar input[type="color"] {
  padding: 2px;
  width: 31px !important;
  height: 26px;
}
.canvas .toolbar.paintBar input[type="range"] {
  width: 82px !important;
}
.stage:focus {
  outline: none;
}
.preview :deep(.Drawing .ink) {
  pointer-events: none;
}
.stage.drawing,
.drawing :deep(.placement) {
  cursor: crosshair;
}
.placement.Drawing {
  border: 0;
  background: none;
  pointer-events: none;
  border-radius: 0;
}
.draft,
.guides {
  position: absolute;
  pointer-events: none;
  overflow: visible;
}
.guides {
  inset: 0;
}
@container (max-width:620px) {
  .paintBar strong,
  .paintBar small {
    display: none;
  }
  .canvas .paintBar .paintTools button {
    padding: 4px 5px;
    min-width: 25px;
  }
}
</style>
