<script setup lang="ts">
import { ref } from "vue";
import { prefs as p, languages, palettes, t } from "../preferences";
import { ui, task, project } from "../store";
import { engines } from "../types";
import { api } from "../api";
const page = ref(
    ui.editor === "Rattle" ? "Rattle and Verification" : "General",
  ),
  result = ref("");
const pageIcons = [
  "settings",
  "tune",
  "leftPanel",
  "edit",
  "Category",
  "save",
  "play",
  "menu",
  "Object",
  "Verification",
  "Graph",
  "Character",
  "plus",
  "help",
];
const pages = [
  "General",
  "Appearance",
  "Workspace",
  "Editors",
  "Projects",
  "Files and Storage",
  "Performance",
  "Shortcuts",
  "Engines",
  "Rattle and Verification",
  "AI and MCP",
  "Collaboration",
  "Extensions",
  "About",
];
</script>
<template>
  <div class="shade">
    <section class="dialog settings">
      <div class="row">
        <h2>{{ t("Settings") }}</h2>
        <span class="grow" /><button @click="ui.dialog = ''">
          <Icon name="close" />
        </button>
      </div>
      <div class="row grow" style="align-items: stretch">
        <nav class="scroll">
          <button
            v-for="(v, i) in pages"
            :class="{ active: v === page }"
            @click="page = v"
          >
            <Icon :name="pageIcons[i]" :size="16" />{{ t(v) }}
          </button>
        </nav>
        <section class="scroll grow pad stack">
          <h3>{{ t(page) }}</h3>
          <template v-if="page === 'General'"
            ><label
              >{{ t("Language")
              }}<select v-model="p.language">
                <option v-for="v in languages">{{ v }}</option>
              </select></label
            ><label>{{ t("Owner") }}<input v-model="p.author" /></label
          ></template>
          <template v-if="page === 'Appearance'"
            ><div class="row wrap swatches">
              <button
                v-for="v in [...Object.keys(palettes), 'Custom']"
                :class="{ active: p.theme === v }"
                @click="p.theme = v"
              >
                <i :style="{ background: (palettes[v] || p.custom)[5] }" />{{
                  v
                }}
              </button>
            </div>
            <div v-if="p.theme === 'Custom'" class="form">
              <label
                v-for="(v, i) in [
                  'Background',
                  'Panel',
                  'Bar',
                  'Button',
                  'Text',
                  'Accent',
                ]"
                >{{ t(v) }}<input type="color" v-model="p.custom[i]"
              /></label>
            </div>
            <label
              class="row"
              v-for="k in ['glass', 'compact', 'motion', 'spot'] as const"
              ><input type="checkbox" v-model="p[k]" />{{
                t(
                  {
                    glass: "Frosted glass",
                    compact: "Compact",
                    motion: "Animations",
                    spot: "Cursor spotlight",
                  }[k],
                )
              }}</label
            >
            <label
              class="row"
              v-for="k in ['opacity', 'blur', 'font', 'scale'] as const"
              >{{ t(k) }} · {{ p[k] }}<span class="grow" /><input
                v-model.number="p[k]"
                type="range"
                :min="{ opacity: 45, blur: 0, font: 12, scale: 80 }[k]"
                :max="
                  { opacity: 100, blur: 50, font: 18, scale: 130 }[k]
                " /></label
          ></template>
          <template v-if="page === 'Workspace'"
            ><label
              class="row"
              v-for="k in ['tree', 'inspector', 'browser'] as const"
              ><input type="checkbox" v-model="p[k]" />{{ t(k) }}</label
            ><button
              @click="
                Object.assign(p, {
                  left: 250,
                  right: 298,
                  bottom: 202,
                  console: true,
                  consoleWidth: 360,
                  tree: true,
                  inspector: true,
                  browser: true,
                })
              "
            >
              {{ t("Reset") }}
            </button></template
          >
          <template v-if="page === 'Editors'"
            ><label class="row"
              ><input type="checkbox" v-model="p.snap" />{{
                t("Snap to grid")
              }}</label
            ><label
              >{{ t("Grid")
              }}<select v-model="p.grid">
                <option v-for="n in [1, 5, 10, 20, 32, 50, 100]" :value="n">
                  {{ n }}
                </option>
              </select></label
            ></template
          >
          <template v-if="page === 'Projects'"
            ><p>{{ ui.path || "*.ecb" }}</p>
            <small>Schema 1 · UTF-8 JSON</small></template
          >
          <label v-if="page === 'Files and Storage'"
            >{{ t("Autosave") }} · s<select v-model="p.auto">
              <option v-for="v in [0, 10, 30, 60, 120]" :value="v">
                {{ v || "Off" }}
              </option>
            </select></label
          >
          <label v-if="page === 'Performance'"
            >{{ t("Undo") }} · {{ p.limit
            }}<input type="range" min="5" max="100" v-model.number="p.limit"
          /></label>
          <pre v-if="page === 'Shortcuts'">
Ctrl S     Save
Ctrl Z     Undo
Ctrl Y     Redo
Ctrl K     Search
Ctrl D     Duplicate
F2         Rename
Delete     Delete</pre>
          <label v-if="page === 'Engines'"
            >{{ t("Engine")
            }}<select v-model="p.engine">
              <option v-for="v in engines">{{ v }}</option>
            </select></label
          >
          <template v-if="page === 'Rattle and Verification'"
            ><p>Linux x86-64 · Docker Desktop · Rattle 3237c149</p>
            <label
              >Trusted local image ID<input
                v-model.trim="p.image"
                placeholder="sha256:…" /></label
            ><button
              @click="task(async () => (result = await api.probe(p.image)))"
            >
              Check Docker image
            </button>
            <pre>{{ result }}</pre>
            <small
              >Only check trusted contracts. No network · 16 GiB · 15 min.
              Review the build log and assumptions.</small
            ></template
          >
          <template v-if="page === 'AI and MCP'"
            ><p>Read-only · stdio</p>
            <pre>
"Energy Concept Builder.exe" --mcp "{{
                project ? ui.path : "project.ecb"
              }}"</pre>
          </template>
          <p v-if="page === 'Collaboration'">
            Git · .ecb-cache/history · {{ p.author }}
          </p>
          <p v-if="page === 'Extensions'">0 · Built-in editors only</p>
          <p v-if="page === 'About'">
            Energy Concept Builder 0.1.0<br />Energy Project by Suharik
            Studios<br /><br />Design the game before you build it.
          </p>
        </section>
      </div>
    </section>
  </div>
</template>
