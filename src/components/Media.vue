<script setup lang="ts">
import { ref, watch, defineAsyncComponent, computed } from "vue";
import { api } from "../api";
import type { Entity } from "../types";
const Model = defineAsyncComponent(() => import("./Model.vue"));
const props = defineProps<{ asset: Entity; thumb?: boolean }>(),
  url = ref(""),
  error = ref("");
const text = computed(() =>
  url.value.startsWith("data:text")
    ? new TextDecoder().decode(
        Uint8Array.from(atob(url.value.split(",")[1].slice(0, 262144)), (x) =>
          x.charCodeAt(0),
        ),
      )
    : "",
);
watch(
  () => props.asset.file,
  async () => {
    url.value = "";
    error.value = "";
    if (props.thumb && !/\.(png|webp|gif|svg|jpe?g)$/i.test(props.asset.file))
      return;
    try {
      url.value = await api.preview(props.asset);
    } catch (e) {
      error.value = String(e);
    }
  },
  { immediate: true },
);
</script>
<template>
  <div class="media" :class="{ thumb }">
    <img
      v-if="url.startsWith('data:image')"
      :src="url"
      loading="lazy"
      draggable="false"
      @error="error = 'Unsupported image'"
    />
    <audio v-else-if="url.startsWith('data:audio')" controls :src="url" /><video
      v-else-if="url.startsWith('data:video')"
      controls
      :src="url"
    />
    <pre v-else-if="text">{{ text }}</pre>
    <Model v-else-if="url.startsWith('data:model')" :url="url" />
    <Icon v-else :name="error ? 'warn' : 'Document'" :size="30" /><small
      v-if="!thumb"
      >{{ asset.name }} · {{ asset.file }} {{ error }}</small
    >
  </div>
</template>
