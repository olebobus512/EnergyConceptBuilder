<script setup lang="ts">
import { ref, computed } from "vue";
import {
  current as e,
  create,
  ui,
  add,
  remove,
  incoming,
  project,
  task,
  panel,
  log,
  all,
} from "../store";
import { api } from "../api";
import {
  showMenu,
  command as c,
  clipboard,
  type Entries,
} from "../contextMenu";
import { t } from "../preferences";
import { engines, kinds } from "../types";
const name = ref(""),
  format = ref("Package"),
  deps = ref(true),
  id = ref(e.value?.id || ""),
  path = ref("");
function actionMenu(ev: MouseEvent) {
  const items: Entries = [];
  if (ui.dialog === "create")
    items.push(c("Create", "plus", () => add(name.value), !name.value));
  if (ui.dialog === "export")
    items.push(
      c("Export", "export", () => task(send)),
      ...(path.value
        ? [c("Copy path", "copy", () => clipboard(path.value))]
        : []),
    );
  if (ui.dialog === "meta" || ui.dialog === "discard")
    items.push(c("Copy project path", "copy", () => clipboard(ui.path)));
  if (ui.dialog === "delete")
    items.push(
      c("Copy name", "copy", () =>
        clipboard(
          all.value
            .filter((a) => ui.selected.includes(a.id))
            .map((a) => a.name)
            .join("\n"),
        ),
      ),
    );
  showMenu(ev, project.value!.meta.name, [
    ...items,
    null,
    c("Close", "close", () => (ui.dialog = ""), false, "Esc"),
  ]);
}
function discard() {
  ui.dialog = "";
  project.value = undefined;
  ui.path = "";
}
const count = computed(() =>
  ui.selected.reduce((n, id) => n + incoming(id).length, 0),
);
async function send() {
  path.value =
    (await api.export(
      project.value!,
      id.value || null,
      format.value,
      deps.value,
    )) || "";
  if (path.value) {
    log(path.value);
    panel("Output");
  }
}
</script>
<template>
  <div class="shade" @contextmenu="actionMenu">
    <section class="dialog narrow">
      <div v-if="ui.dialog === 'discard'" class="stack">
        <h2>{{ t("Discard changes") }}?</h2>
        <p>{{ ui.path }}</p>
        <button class="danger" @click="discard">
          {{ t("Discard changes") }}
        </button>
      </div>
      <div v-if="ui.dialog === 'meta' && project" class="stack">
        <h2>{{ t("Project") }}</h2>
        <label>{{ t("Name") }}<input v-model="project.meta.name" /></label>
        <label
          >{{ t("Description") }}<textarea v-model="project.meta.description" />
        </label>
        <label
          >Cover · ≤ 1 MiB<select v-model="project.meta.cover">
            <option :value="null">—</option>
            <option
              v-for="a in all.filter(
                (a) =>
                  a.kind === 'Asset' &&
                  /\.(svg|png|jpe?g|gif|webp)$/i.test(a.file),
              )"
              :value="a.id"
            >
              {{ a.name }}
            </option>
          </select></label
        >
        <div class="form">
          <label
            >{{ t("Engine")
            }}<select v-model="project.meta.engine">
              <option v-for="v in engines">{{ v }}</option>
            </select></label
          >
          <label
            v-for="k in [
              'version',
              'genre',
              'platforms',
              'dimension',
              'units',
              'mode',
            ] as const"
            >{{ t(k[0].toUpperCase() + k.slice(1))
            }}<input v-model="project.meta[k]"
          /></label>
        </div>
      </div>
      <form
        v-if="ui.dialog === 'create'"
        @submit.prevent="add(name)"
        class="stack"
      >
        <h2>{{ t("Create") }}</h2>
        <label
          >{{ t("Type")
          }}<select v-model="ui.create">
            <option v-for="v in kinds" :value="v">{{ t(v) }}</option>
          </select></label
        ><label
          >{{ t("Name")
          }}<input v-model.trim="name" autofocus required /></label
        ><label
          >{{ t("Category")
          }}<select v-model="ui.parent">
            <option :value="null">/</option>
            <option
              v-for="v in all.filter((e) => e.kind === 'Category')"
              :value="v.id"
            >
              {{ v.name }}
            </option>
          </select></label
        ><button class="primary" :disabled="!name">{{ t("Create") }}</button>
      </form>
      <template v-if="ui.dialog === 'delete'"
        ><h2>{{ t("Delete") }} · {{ ui.selected.length }}?</h2>
        <p>{{ t("Backlinks") }} · {{ count }}</p>
        <p v-for="v in all.filter((a) => ui.selected.includes(a.id))">
          {{ v.name }}
          <small v-for="link in incoming(v.id)">
            ← {{ all.find((o) => o.id === link.from)?.name }} ·
            {{ link.kind }}</small
          >
        </p>
        <button class="danger" @click="remove">
          {{ t("Delete") }}
        </button></template
      >
      <div v-if="ui.dialog === 'export'" class="stack">
        <h2>AI Context Exporter</h2>
        <select v-model="id">
          <option value="">{{ t("Project") }}</option>
          <option v-for="a in all" :value="a.id">{{ a.name }}</option></select
        ><select v-model="format">
          <option
            v-for="v in ['Package', 'Markdown', 'JSON', 'Text', 'AGENTS.md']"
          >
            {{ v }}
          </option></select
        ><label v-if="id" class="row"
          ><input type="checkbox" v-model="deps" />Include dependencies</label
        ><button class="primary" @click="task(send)">{{ t("Export") }}</button>
        <pre v-if="path">{{ path }}</pre>
      </div>
      <div class="actions">
        <button @click="ui.dialog = ''">{{ t("Close") }}</button>
      </div>
    </section>
  </div>
</template>
