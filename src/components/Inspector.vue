<script setup lang="ts">
import { isDrawing, canFill, nodes } from "../drawing";
import { placementMenu, inspectMenu, entityMenu } from "../menus";
import { ref } from "vue";
import {
  ui,
  current as e,
  instance as item,
  all,
  incoming,
  target,
  select,
  get,
  project,
  boundary,
  task,
  restore,
  highlight,
} from "../store";
import { relations, groups, kinds } from "../types";
import { api } from "../api";
import { t } from "../preferences";
import Description from "./Description.vue";
import Fields from "./Fields.vue";
const rel = ref("References"),
  to = ref(""),
  key = ref(""),
  history = ref<string[]>([]);
const dims = ["x", "y", "w", "h", "angle"] as const;
function addLink() {
  if (e.value && to.value) {
    boundary();
    e.value.links.push({ target: to.value, kind: rel.value });
    to.value = "";
  }
}
function historyList() {
  task(async () => (history.value = await api.history()));
}
defineExpose({ historyList });

import { reparent } from "../store";
function changeParent(parent: string) {
  reparent([e.value!.id], parent || null);
}
function toggleAsset(id: string) {
  const links = e.value!.links,
    i = links.findIndex((l) => l.target === id && l.kind === "Uses Asset");
  if (i >= 0) links.splice(i, 1);
  else links.push({ kind: "Uses Asset", target: id });
}
</script>

<template>
  <div
    class="panel flexcol inspector"
    @contextmenu="item ? placementMenu($event, item) : inspectMenu($event)"
  >
    <div class="head">
      <Icon name="tune" />{{ t("Inspector") }}<span class="grow" /><button
        class="ghost"
        v-if="item"
        @click="ui.item = ''"
      >
        <Icon name="close" />
      </button>
    </div>
    <div v-if="e" class="scroll pad stack" :key="item?.id || e.id">
      <template v-if="item">
        <strong>{{
          isDrawing(item) ? t(item.properties.shape) : item.kind
        }}</strong><input v-model="item.label" :placeholder="t('Name')" />
        <select v-if="!isDrawing(item)" v-model="item.target">
          <option :value="null">—</option>
          <option v-for="v in all" :value="v.id">{{ v.name }}</option>
        </select>
        <div class="form">
          <label v-for="k in dims"
            >{{ k === "angle" ? t("Angle") : k
            }}<input
              type="number"
              :min="['w', 'h'].includes(k) ? 1 : undefined"
              :value="item[k]"
              @change="
                item[k] = Math.max(
                  ['w', 'h'].includes(k) ? 1 : -100000,
                  Number(($event.target as HTMLInputElement).value),
                )
              " /></label
          ><label
            >{{ t("Color") }}<input type="color" v-model="item.color"
          /></label>
        </div>
        <label>{{ t("Layer / Floor") }}<input v-model="item.layer" /></label>
        <section class="stack drawProperties" v-if="isDrawing(item)">
          <label
            >{{ t("Stroke width") }} · {{ item.properties.size }} px<input
              type="range"
              min="1"
              max="80"
              v-model="item.properties.size"
          /></label>
          <label
            >{{ t("Paint opacity") }} · {{ item.properties.opacity }}%<input
              type="range"
              min="1"
              max="100"
              v-model="item.properties.opacity"
          /></label>
          <label v-if="item.properties.shape === 'Rectangle'"
            >{{ t("Corner radius") }} · {{ item.properties.radius }} px<input
              type="range"
              min="0"
              max="160"
              v-model="item.properties.radius"
          /></label>
          <label
            class="row"
            v-if="item.properties.shape === 'Vector' && nodes(item).length >= 3"
            ><input
              type="checkbox"
              true-value="true"
              false-value="false"
              v-model="item.properties.closed"
            />{{ t("Closed path") }}</label
          >
          <label
            class="row"
            v-if="
              canFill(item.properties.shape) &&
              (item.properties.shape !== 'Vector' ||
                item.properties.closed === 'true')
            "
            ><input
              type="checkbox"
              true-value="true"
              false-value="false"
              v-model="item.properties.filled"
            />{{ t("Fill") }}</label
          >
          <button
            v-if="item.properties.cuts"
            @click="delete item.properties.cuts"
          >
            <Icon name="reset" />{{ t("Restore erased areas") }}
          </button>
        </section>
        <template v-else
          ><strong>{{ t("Overrides") }}</strong
          ><label v-for="(_, k) in item.properties"
            >{{ k }}<input v-model="item.properties[k]"
          /></label>
          <div class="row">
            <input class="grow" v-model="key" :placeholder="t('Name')" /><button
              :disabled="!key || key in item.properties"
              @click="
                item.properties[key] = '';
                key = '';
              "
            >
              <Icon name="plus" />
            </button>
          </div>
        </template>
        <button
          class="danger"
          @click="
            e.items.splice(e.items.indexOf(item), 1);
            ui.item = '';
          "
        >
          {{ t("Delete") }}
        </button>
      </template>
      <template v-else>
        <details open id="General">
          <summary>{{ t("General") }}</summary>
          <div class="row">
            <input type="color" v-model="e.color" /><input
              class="grow"
              v-model="e.name"
            /><button class="ghost" @click="e.star = !e.star">
              <Icon :name="e.star ? 'star' : 'fav'" />
            </button>
          </div>
          <div class="row">
            <select
              v-model="e.kind"
              :disabled="['Category', 'Asset'].includes(e.kind)"
            >
              <option
                v-for="k in [...kinds, 'Asset']"
                :value="k"
                :disabled="['Category', 'Asset'].includes(k)"
              >
                {{ t(k) }}
              </option>
            </select>
            <select
              class="grow"
              :value="e.parent || ''"
              @change="changeParent(($event.target as HTMLSelectElement).value)"
            >
              <option value="">/</option>
              <option
                v-for="c in all.filter(
                  (v) => v.kind === 'Category' && v.id !== e!.id,
                )"
                :value="c.id"
              >
                {{ c.name }}
              </option>
            </select>
          </div>
          <small>{{ project?.meta.engine }} · {{ project?.meta.units }}</small>
        </details>
        <details id="Description">
          <summary>{{ t("Description") }}</summary>
          <Description small v-model="e.description" />
        </details>
        <details
          v-for="g in groups"
          :id="g"
          :open="['Properties', 'Variables'].includes(g)"
        >
          <summary>
            {{ t(g) }}
            <small>{{ e.fields.filter((f) => f.group === g).length }}</small>
          </summary>
          <Fields :group="g" />
        </details>
        <details id="Logic">
          <summary>{{ t("Logic") }}</summary>
          <button v-for="v in ['Logic', 'Rattle']" @click="ui.editor = v">
            <Icon :name="v" />{{ t(v) }}
          </button>
        </details>
        <details id="Relationships">
          <summary>{{ t("Relationships") }} · {{ e.links.length }}</summary>
          <div
            class="row"
            v-for="(l, i) in e.links"
            @contextmenu="get(l.target) && entityMenu($event, get(l.target)!)"
          >
            <button class="grow clip" @click="select(l.target)">
              {{ l.kind }} · {{ target(l.target)?.label || "⚠" }}</button
            ><button @click="e.links.splice(i, 1)">
              <Icon name="close" />
            </button>
          </div>
          <select v-model="rel">
            <option v-for="v in relations">{{ v }}</option>
          </select>
          <div class="row">
            <select class="grow" v-model="to">
              <option value="">—</option>
              <option v-for="v in all" :value="v.id">
                {{ v.name }}
              </option></select
            ><button @click="addLink" :disabled="!to">
              <Icon name="plus" />
            </button>
          </div>
          <h4>{{ t("Backlinks") }}</h4>
          <button
            class="link"
            v-for="l in incoming(e.id)"
            @click="select(l.from)"
            @contextmenu="entityMenu($event, get(l.from)!)"
          >
            {{ get(l.from)?.name }}
          </button>
        </details>
        <details id="Assets">
          <summary>{{ t("Assets") }}</summary>
          <div
            v-for="a in all.filter((x) => x.kind === 'Asset' && x.id !== e!.id)"
            @contextmenu="entityMenu($event, a)"
          >
            <label class="row"
              ><input
                type="checkbox"
                :checked="
                  e.links.some(
                    (l) => l.kind === 'Uses Asset' && l.target === a.id,
                  )
                "
                @change="toggleAsset(a.id)"
              />{{ a.name }}</label
            >
          </div>
        </details>
        <details open id="Status">
          <summary>{{ t("Status") }}</summary>
          <select v-model="e.status">
            <option
              :value="v"
              v-for="v in [
                'Draft',
                'In progress',
                'Review',
                'Ready',
                'Blocked',
              ]"
            >
              {{ t(v) }}
            </option></select
          ><input v-model="e.owner" :placeholder="t('Owner')" />
        </details>
        <details
          id="History"
          @toggle="($event.target as HTMLDetailsElement).open && historyList()"
        >
          <summary>{{ t("History") }}</summary>
          <small
            >{{ new Date(e.created).toLocaleString() }} →
            {{ new Date(e.modified).toLocaleString() }}</small
          >
          <button
            v-for="v in history.slice(0, 60)"
            @click="
              task(async () => restore(JSON.stringify(await api.previous(v))))
            "
          >
            <Icon name="history" />{{ t("Restore") }} ·
            {{ new Date(+v.split("-")[0]).toLocaleString() }}
          </button>
        </details>
      </template>
    </div>
  </div>
</template>
<style scoped>
.drawProperties {
  flex: none;
  gap: 6px;
  margin-block: 6px 10px;
}
.drawProperties input[type="range"] {
  width: 100%;
}
</style>
