<script setup lang="ts">
import { ref, computed, onMounted, reactive } from "vue";
import { api } from "../api";
import { prefs, t } from "../preferences";
import { engines, emptyMeta, type Recent } from "../types";
import { task, ui, load } from "../store";
import Blueprint from "./Blueprint.vue";
const recents = ref<Recent[]>([]),
  search = ref(""),
  base = ref(""),
  meta = reactive(emptyMeta());
const filtered = computed(() =>
  recents.value.filter((r) =>
    (r.meta.name + r.meta.engine + r.path)
      .toLowerCase()
      .includes(search.value.toLowerCase()),
  ),
);
onMounted(async () => {
  try {
    const result = await api.startup();
    if (result) load(result);
    else recents.value = await api.recent();
  } catch (e) {
    ui.error = String(e);
    recents.value = await api.recent();
  }
});
function open(path?: string, copy = false) {
  task(async () => {
    const r = await api.open(path, copy);
    if (r) load(r);
  });
}
function start(demo = false) {
  Object.assign(
    meta,
    emptyMeta(),
    { engine: prefs.engine },
    demo
      ? {
          name: "Concept Demo",
          description: "Inventory, market and purchase rules",
          template: "Concept Demo",
          genre: "Adventure",
          dimension: "2D",
        }
      : {},
  );
  profile();
  ui.dialog = "new";
}
function profile() {
  meta.units =
    meta.engine === "Unreal Engine"
      ? "cm"
      : meta.engine === "GameMaker"
        ? "px"
        : "m";
}
function submit() {
  task(async () => {
    const r = await api.create(meta, base.value);
    if (r) load(r);
  });
}
const inputs = ["genre", "platforms"] as const;
</script>
<template>
  <div class="manager">
    <header class="row">
      <img src="/mark.svg" width="24" /><b>Energy Concept Builder</b
      ><span class="muted">/</span><span>{{ t("Project Manager") }}</span
      ><span class="grow" /><button @click="ui.dialog = 'settings'">
        <Icon name="settings" />{{ t("Settings") }}
      </button>
    </header>
    <main class="launch">
      <section class="hero panel">
        <Blueprint />
        <div class="intro">
          <div class="eyebrow">
            SUHARIK STUDIOS &nbsp; / &nbsp; ENERGY PROJECT
          </div>
          <h1>Energy Concept Builder</h1>
          <p>Design the game before you build it.</p>
          <div class="row">
            <button class="primary" @click="start()">
              <Icon name="plus" />{{ t("New project") }}</button
            ><button @click="open()">
              <Icon name="open" />{{ t("Open project") }}</button
            ><button @click="open(undefined, true)">
              <Icon name="import" />{{ t("Import") }}
            </button>
          </div>
        </div>
      </section>
      <div class="row listhead">
        <h2>{{ t("Recent projects") }}</h2>
        <small>{{ recents.length }}</small><span class="grow" /><label
          class="search"
          ><Icon name="search" /><input
            v-model="search"
            :placeholder="t('Search')"
        /></label>
      </div>
      <section class="projects panel">
        <button
          v-for="r in filtered"
          :key="r.path"
          @click="open(r.path)"
          class="projectRow"
        >
          <span class="cover"
            ><img
              v-if="r.cover"
              :src="r.cover"
              style="
                width: 55px;
                height: 44px;
                object-fit: cover;
                border-radius: 10px;
              " /><Icon
              v-else
              :name="r.meta.template === 'Concept Demo' ? 'Map' : 'Object'"
              :size="28" /></span
          ><span class="grow clip"
            ><b>{{ r.meta.name }}</b
            ><small class="clip">{{ r.path }}</small></span
          ><span>{{ r.meta.engine }} {{ r.meta.version }}</span
          ><small>{{ new Date(r.modified).toLocaleString() }}</small
          ><Icon name="right" />
        </button>
        <div v-if="!filtered.length" class="empty">
          <Icon name="open" :size="32" />{{
            search ? "0 · " + search : t("No recent projects")
          }}
        </div>
      </section>
      <button class="demo" @click="start(true)">
        <Icon name="Map" :size="22" /><strong>Concept Demo</strong
        ><span class="muted"
          >Market square &nbsp; / &nbsp; Inventory &nbsp; / &nbsp; Shop UI</span
        ><span class="grow" />{{ t("Create") }}<Icon name="go" />
      </button>
    </main>
    <footer class="row muted">
      Energy Project by Suharik Studios<span class="grow" />ECB &nbsp; 0.1.0
    </footer>
    <div v-if="ui.dialog === 'new'" class="shade">
      <form class="dialog" @submit.prevent="submit">
        <h2>{{ t("New project") }}</h2>
        <div class="form">
          <label
            >{{ t("Game name")
            }}<input
              autofocus
              v-model.trim="meta.name"
              required
              maxlength="100"
          /></label>
          <label
            >{{ t("Template")
            }}<select v-model="meta.template">
              <option
                v-for="v in ['Standard', 'Blank', 'Concept Demo']"
                :value="v"
              >
                {{ t(v) }}
              </option>
            </select></label
          >
          <label class="wide"
            >{{ t("Location") }}
            <div class="row">
              <input
                readonly
                class="grow"
                :value="base"
                :placeholder="t('Choose folder')"
              /><button
                type="button"
                @click="task(async () => (base = (await api.folder()) || base))"
              >
                <Icon name="open" />{{ t("Choose folder") }}
              </button>
            </div></label
          >
          <label class="wide"
            >{{ t("Description") }}<textarea v-model="meta.description" />
          </label>
          <label
            >{{ t("Engine")
            }}<select v-model="meta.engine" @change="profile">
              <option v-for="v in engines">{{ v }}</option>
            </select></label
          >
          <label>{{ t("Version") }}<input v-model="meta.version" /></label>
          <label v-for="k in inputs"
            >{{ t(k[0].toUpperCase() + k.slice(1)) }}<input v-model="meta[k]"
          /></label>
          <label
            >{{ t("Type")
            }}<select v-model="meta.dimension">
              <option v-for="v in ['2D', '2.5D', '3D']">{{ v }}</option>
            </select></label
          >
          <label
            >{{ t("Mode")
            }}<select v-model="meta.mode">
              <option value="Single player">{{ t("Single player") }}</option>
              <option value="Multiplayer">{{ t("Multiplayer") }}</option>
            </select></label
          >
          <label
            >{{ t("Units")
            }}<select v-model="meta.units">
              <option v-for="v in ['m', 'cm', 'px', 'ft']">{{ v }}</option>
            </select></label
          >
        </div>
        <div class="actions">
          <button type="button" @click="ui.dialog = ''">
            {{ t("Cancel") }}</button><button
            class="primary"
            :disabled="!base || !meta.name || ui.busy"
          >
            {{ t("Create") }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
