<script setup lang="ts">
import { ref, computed } from "vue";
import { api } from "../api";
import {
  ui,
  boundary,
  current as e,
  project,
  reports,
  all,
  panel,
  analyze,
  fail,
  log,
} from "../store";
import { command as c, showMenu, clipboard } from "../contextMenu";
import { settings } from "../store";
import { prefs, t } from "../preferences";
const lang = ref("Rattle"),
  scope = ref("Object"),
  code = ref<HTMLTextAreaElement>(),
  report = computed(() => reports.value.find((r) => r.id === e.value?.id));
let cancel = false;
async function run() {
  if (!project.value || !e.value) return;
  const ids = new Set([e.value.id]);
  if (scope.value === "Category") {
    for (const id of ids)
      for (const a of all.value) if (a.parent === id) ids.add(a.id);
  }
  const work = all.value.filter(
    (v) => (v.rt || v.antt) && (scope.value === "Project" || ids.has(v.id)),
  );
  ui.checking = true;
  cancel = false;
  panel("Verification");
  try {
    for (const v of work) {
      if (cancel) break;
      const r = await api.verify(project.value, v.id, prefs.image);
      log(v.name + " · " + r.status);
      await analyze();
      if (r.status === "Toolchain Unavailable") break;
    }
  } catch (e) {
    fail(e);
  } finally {
    ui.checking = false;
  }
}
async function fromAsset(id: string) {
  const a = all.value.find((v) => v.id === id);
  if (!a || !e.value) return;
  const file = lang.value === "Rattle" ? "rt" : "antt";
  const entity = e.value;
  const src = await api.preview(a);
  if (!src.startsWith("data:text")) throw Error("Source unavailable");
  const code = new TextDecoder("utf-8", { fatal: true }).decode(
    Uint8Array.from(atob(src.split(",")[1]), (v) => v.charCodeAt(0)),
  );
  boundary();
  entity[file] = code;
  entity.modified = Date.now();
}
function jump(line: string) {
  const m = line.match(/(lib.rt|Lib.antt):(\d+)/);
  if (!m) return;
  lang.value = m[1] === "lib.rt" ? "Rattle" : "AnTT";
  setTimeout(() => {
    const el = code.value!;
    const n = el.value
      .split("\n")
      .slice(0, +m[2] - 1)
      .reduce((s, l) => s + l.length + 1, 0);
    el.focus();
    el.setSelectionRange(n, n + 1);
  }, 10);
}
function menu(ev: MouseEvent) {
  showMenu(ev, lang.value, [
    c("Rattle", "Rattle", () => (lang.value = "Rattle")),
    c("AnTT", "Rattle", () => (lang.value = "AnTT")),
    c(
      "Copy all",
      "copy",
      () => clipboard(code.value?.value || ""),
      !code.value?.value,
    ),
    null,
    ui.checking
      ? c("Cancel", "close", () => {
          cancel = true;
          return api.cancel();
        })
      : c(
          "Check",
          "Verification",
          run,
          scope.value === "Object" && !e.value?.rt && !e.value?.antt,
        ),
    c("Rattle and Verification", "settings", () =>
      settings("Rattle and Verification"),
    ),
  ]);
}
</script>
<template>
  <div v-if="e" class="scroll sheet" @contextmenu="menu">
    <div class="row wrap">
      <div class="connected">
        <button
          v-for="v in ['Rattle', 'AnTT']"
          :class="{ active: lang === v }"
          @click="lang = v"
        >
          {{ v }}
        </button>
      </div>
      <span class="grow" /><select v-model="scope">
        <option>Object</option>
        <option v-if="e.kind === 'Category'">Category</option>
        <option>Project</option></select
      ><button
        v-if="ui.checking"
        @click="
          cancel = true;
          api.cancel();
        "
      >
        {{ t("Cancel") }}</button
      ><button
        v-else
        class="primary"
        :disabled="scope === 'Object' && !e.rt && !e.antt"
        @click="run"
      >
        <Icon name="Verification" />Check
      </button>
    </div>
    <h3>
      {{ e.name }} / {{ lang === "Rattle" ? "src/lib.rt" : "proofs/Lib.antt" }}
    </h3>
    <select
      v-if="!e[lang === 'Rattle' ? 'rt' : 'antt']"
      @change="
        fromAsset(($event.target as HTMLSelectElement).value).catch(fail)
      "
    >
      <option value="">Import · {{ lang }}</option>
      <option
        v-for="a in all.filter((x) =>
          x.file.endsWith(lang === 'Rattle' ? '.rt' : '.antt'),
        )"
        :value="a.id"
      >
        {{ a.name }}
      </option>
    </select>
    <textarea
      ref="code"
      class="code"
      spellcheck="false"
      rows="13"
      v-model="e[lang === 'Rattle' ? 'rt' : 'antt']"
    />
    <h3>
      {{
        ui.checking
          ? "Checking"
          : report?.status || (e.rt || e.antt ? "Not Checked" : "Not Specified")
      }}
    </h3>
    <small v-if="report"
      >{{ new Date(report.time).toLocaleString() }} · {{ report.tool }} ·
      //ecb:ecb</small
    >
    <pre v-for="line in report?.log.split('\n')" @click="jump(line)">{{
      line
    }}</pre>
    <p v-if="report?.status === 'Outdated'">
      Review changes to descriptions and dependencies before relying on this
      contract.
    </p>
    <button @click="ui.dialog = 'settings'">
      <Icon name="settings" />Rattle · {{ t("Settings") }}
    </button>
  </div>
</template>
