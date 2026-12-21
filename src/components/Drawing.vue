<script setup lang="ts">
import { computed } from "vue";
import type { Item } from "../types";
import { nodes, path, cuts, hasNodes, canFill, type Cut } from "../drawing";
const props = defineProps<{
  item: Item;
  cut?: Cut;
  edit?: boolean;
  zoom: number;
  draft?: boolean;
}>();
defineEmits<{ node: [event: PointerEvent, index: number] }>();
const p = computed(() => props.item.properties);
const points = computed(() => nodes(props.item));
const saved = computed(() => cuts(props.item));
const masks = computed(() =>
  props.cut ? [...saved.value, props.cut] : saved.value,
);
const maskId = computed(() => "erase-" + props.item.id);
const filled = computed(
  () =>
    canFill(p.value.shape) &&
    p.value.filled === "true" &&
    (p.value.shape !== "Vector" || p.value.closed === "true"),
);
</script>
<template>
  <svg class="art" :data-shape="p.shape" :class="{ interactive: !draft }">
    <defs v-if="masks.length">
      <mask
        :id="maskId"
        :x="-item.w - 256"
        :y="-item.h - 256"
        :width="item.w * 3 + 512"
        :height="item.h * 3 + 512"
        maskUnits="userSpaceOnUse"
      >
        <rect
          :x="-item.w - 256"
          :y="-item.h - 256"
          :width="item.w * 3 + 512"
          :height="item.h * 3 + 512"
          fill="white"
        />
        <path
          v-for="(m, n) in masks"
          :key="n"
          :d="m.d"
          :transform="'scale(' + item.w / m.w + ' ' + item.h / m.h + ')'"
          stroke="black"
          fill="none"
          :stroke-width="m.size"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </mask>
    </defs>
    <g
      :mask="masks.length ? 'url(#' + maskId + ')' : undefined"
      :opacity="Number(p.opacity) / 100"
      stroke-linejoin="round"
      stroke-linecap="round"
      :fill="filled ? item.color : 'none'"
      :stroke="item.color"
      :stroke-width="p.size"
      class="ink"
    >
      <rect
        v-if="p.shape === 'Rectangle'"
        :width="item.w"
        :height="item.h"
        :rx="p.radius"
      />
      <ellipse
        v-else-if="p.shape === 'Ellipse'"
        :cx="item.w / 2"
        :cy="item.h / 2"
        :rx="item.w / 2"
        :ry="item.h / 2"
      />
      <path v-else :d="path(item, points)" />
    </g>
    <template v-if="edit && hasNodes(p.shape)">
      <circle
        v-for="(point, index) in points"
        :key="index"
        :cx="point[0]"
        :cy="point[1]"
        :r="5 / zoom"
        :stroke-width="1.5 / zoom"
        class="node"
        @pointerdown.left.stop="$emit('node', $event, index)"
      />
    </template>
  </svg>
</template>
<style scoped>
.art {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}
.interactive .ink {
  pointer-events: visiblePainted;
}
.node {
  pointer-events: all;
  fill: var(--panel);
  stroke: var(--accent);
  cursor: crosshair;
}
.node:hover {
  fill: var(--accent);
}
</style>
