<script setup lang="ts">
import { tools as paintTools } from "../drawing";
import {
  computed,
  ref,
  reactive,
  onBeforeUnmount,
  watch,
  onMounted,
} from "vue";
import {
  prefs,
  preview,
  defaults,
  languages,
  palettes,
  t,
  type Preferences,
} from "../preferences";
import { ui, task, project } from "../store";
import { engines } from "../types";
import { api } from "../api";
import { showMenu, command } from "../contextMenu";
const p = reactive<Preferences>({ ...prefs, custom: [...prefs.custom] });
preview.value = p;
const initial = JSON.stringify(p);
const dirty = computed(() => JSON.stringify(p) !== initial);
const previous = document.activeElement as HTMLElement | null;
const box = ref<HTMLElement>(),
  searchBox = ref<HTMLInputElement>();
onMounted(() => box.value?.focus());
onBeforeUnmount(() => {
  preview.value = undefined;
  ui.settingsPage = "";
  previous?.focus({ preventScroll: true });
});
function close() {
  ui.dialog = "";
}
function save() {
  Object.assign(prefs, p, { custom: [...p.custom] });
  close();
}
const query = ref(""),
  result = ref("");
type Section = {
  id: string;
  icon: string;
  keys: (keyof Preferences)[];
  terms?: string[];
};
const pages: Section[] = [
  {
    id: "General",
    icon: "gear",
    keys: ["language", "reopen", "recover"],
    terms: [
      "Language",
      "Startup",
      "Reopen last project",
      "crash",
      "сбой",
      "восстановление",
      ...languages,
    ],
  },
  {
    id: "Appearance",
    icon: "palette",
    keys: [
      "theme",
      "custom",
      "glass",
      "compact",
      "motion",
      "spot",
      "blur",
      "opacity",
      "font",
      "scale",
    ],
    terms: [
      "Theme",
      "Frosted glass",
      "Compact",
      "Cursor spotlight",
      "Animations",
      "Color",
      "оформление",
      ...Object.keys(palettes),
    ],
  },
  {
    id: "Workspace",
    icon: "leftPanel",
    keys: [
      "left",
      "right",
      "bottom",
      "console",
      "consoleWidth",
      "tree",
      "browser",
      "inspector",
      "thumb",
    ],
    terms: ["Content", "Log", "Objects"],
  },
  {
    id: "Editors",
    icon: "edit",
    keys: ["grid", "snap"],
    terms: ["Map", "UI", "Snap to grid"],
  },
  { id: "Projects", icon: "Category", keys: [], terms: ["ecb", "Copy path"] },
  {
    id: "Files and Storage",
    icon: "save",
    keys: ["auto"],
    terms: ["Autosave", "Save interval"],
  },
  {
    id: "Performance",
    icon: "speed",
    keys: ["limit"],
    terms: ["Undo", "Redo"],
  },
  {
    id: "Shortcuts",
    icon: "keyboard",
    keys: [],
    terms: [
      "Ctrl",
      "F2",
      "Delete",
      "клавиши",
      "Drawing",
      ...Object.keys(paintTools),
    ],
  },
  { id: "Engines", icon: "Object", keys: ["engine"], terms: engines },
  {
    id: "Rattle and Verification",
    icon: "Verification",
    keys: ["image"],
    terms: ["Docker", "AnTT", "проверка"],
  },
  { id: "AI and MCP", icon: "Graph", keys: [], terms: ["stdio", "Read only"] },
  {
    id: "Collaboration",
    icon: "Character",
    keys: ["author"],
    terms: ["Git", "Owner", "Assignee"],
  },
  { id: "Extensions", icon: "plugin", keys: [] },
  { id: "About", icon: "info", keys: [], terms: ["Suharik", "Version"] },
];
const page = ref(
  ui.settingsPage ||
    (ui.editor === "Rattle" ? "Rattle and Verification" : "General"),
);
const title = (id: string) =>
  p.language === "Русский"
    ? t(
        id === "General"
          ? "General settings"
          : id === "Appearance"
            ? "Appearance settings"
            : id,
      )
    : t(id);
const filtered = computed(() =>
  pages.filter((s) => {
    const text = [title(s.id), s.id, t(s.id), ...s.keys, ...(s.terms || [])]
      .map((v) => v + " " + t(v))
      .join(" ")
      .toLowerCase();
    return query.value
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .every((q) => text.includes(q));
  }),
);
const active = computed(() => filtered.value.find((s) => s.id === page.value));
watch(filtered, (list) => {
  if (list.length && !list.some((v) => v.id === page.value))
    page.value = list[0].id;
});
function reset(s: Section) {
  for (const k of s.keys)
    Object.assign(p, { [k]: structuredClone(defaults[k]) });
  if (s.id === "Rattle and Verification") result.value = "";
}
function menu(ev: MouseEvent, s = active.value) {
  showMenu(ev, s ? title(s.id) : t("Settings"), [
    ...(s && s.id !== page.value
      ? [command("Open section", "open", () => (page.value = s.id))]
      : []),
    command(
      "Search settings…",
      "search",
      () => {
        searchBox.value?.focus();
        searchBox.value?.select();
      },
      false,
      "Ctrl F",
    ),
    ...(s?.keys.length
      ? [command("Reset section", "reset", () => reset(s))]
      : []),
    null,
    command("Cancel", "close", close),
    command("Save", "save", save, false, "Ctrl S"),
  ]);
}
function keys(ev: KeyboardEvent) {
  if (ev.ctrlKey && ev.code === "KeyS") {
    ev.preventDefault();
    ev.stopPropagation();
    save();
  }
  if (ev.ctrlKey && ev.code === "KeyF") {
    ev.preventDefault();
    searchBox.value?.focus();
    searchBox.value?.select();
  }
  if (ev.key === "Tab") {
    const items = [
      ...box.value!.querySelectorAll<HTMLElement>(
        "input:not(:disabled),button:not(:disabled),select:not(:disabled),textarea:not(:disabled)",
      ),
    ].filter((i) => i.offsetWidth);
    if (
      ev.shiftKey &&
      (document.activeElement === items[0] ||
        document.activeElement === box.value)
    ) {
      ev.preventDefault();
      items.at(-1)?.focus();
    } else if (!ev.shiftKey && document.activeElement === items.at(-1)) {
      ev.preventDefault();
      items[0]?.focus();
    }
  }
}
const sliders = {
  opacity: [45, 100],
  blur: [0, 50],
  font: [12, 18],
  scale: [80, 130],
};
const switches = {
  glass: "Frosted glass",
  compact: "Compact",
  motion: "Animations",
  spot: "Cursor spotlight",
};
const panels = {
  tree: "Objects",
  browser: "Content",
  inspector: "Inspector",
  console: "Log",
};
const shortcuts = {
  Save: "Ctrl S",
  Undo: "Ctrl Z",
  Redo: "Ctrl Y",
  Search: "Ctrl K",
  Duplicate: "Ctrl D",
  Copy: "Ctrl C",
  Paste: "Ctrl V",
  Rename: "F2",
  Delete: "Del",
};
const mcp = computed(
  () =>
    '"Energy Concept Builder.exe" --mcp "' +
    (project.value ? ui.path : "project.ecb") +
    '"',
);
const copied = ref(false);
async function copy(value: string) {
  await navigator.clipboard.writeText(value);
  copied.value = true;
  setTimeout(() => (copied.value = false), 1300);
}
</script>
<template>
  <div
    class="shade settings-backdrop"
    @pointerdown.self.left="close"
    @contextmenu="menu($event)"
  >
    <section
      class="settings"
      ref="box"
      role="dialog"
      aria-modal="true"
      :aria-label="t('ECB Settings')"
      tabindex="-1"
      @keydown="keys"
    >
      <header>
        <div class="settingsTitle">
          <span><Icon name="gear" /></span>
          <h2>{{ t("ECB Settings") }}</h2>
        </div>
        <label class="settingsSearch"
          ><Icon name="search" :size="14" /><input
            ref="searchBox"
            type="search"
            v-model="query"
            :placeholder="t('Search settings…')"
            :aria-label="t('Search settings…')"
        /></label>
        <small>Energy Concept Builder</small
        ><button class="iconClose" :title="t('Close')" @click="close">
          <Icon name="close" :size="15" />
        </button>
      </header>
      <div class="settingsBody">
        <nav :aria-label="t('Settings')">
          <button
            v-for="s in filtered"
            :key="s.id"
            :class="{ active: s.id === page }"
            :aria-current="s.id === page ? 'page' : undefined"
            @click="page = s.id"
            @contextmenu="menu($event, s)"
          >
            <Icon :name="s.icon" :size="16" />{{ title(s.id) }}
          </button>
        </nav>
        <div v-if="!active" class="empty">
          {{ t("No matching settings")
          }}<button @click="query = ''">{{ t("Clear filter") }}</button>
        </div>
        <main v-else :key="page" class="settingsPane">
          <div class="sectionHead">
            <h3>{{ title(page) }}</h3>
            <button
              v-if="active.keys.length"
              class="sectionReset"
              @click="reset(active)"
            >
              <Icon name="reset" :size="14" />{{ t("Reset section") }}
            </button>
          </div>
          <template v-if="page === 'General'">
            <div class="optionGroup">
              <h4>{{ t("Language") }}</h4>
              <div class="connected wrap">
                <button
                  v-for="lang in languages"
                  :key="lang"
                  :class="{ active: p.language === lang }"
                  :aria-pressed="p.language === lang"
                  @click="p.language = lang"
                >
                  {{ lang }}
                </button>
              </div>
            </div>
            <div class="optionGroup">
              <h4>{{ t("Startup") }}</h4>
              <div class="connected wrap">
                <button
                  v-for="v in [false, true]"
                  :class="{ active: p.reopen === v }"
                  :aria-pressed="p.reopen === v"
                  @click="p.reopen = v"
                >
                  {{ t(v ? "Reopen last project" : "Project Manager") }}
                </button>
              </div>
            </div>
            <label class="optionLine"
              >{{ t("Offer to reopen the last saved project after a crash")
              }}<input type="checkbox" v-model="p.recover"
            /></label>
            <div class="noteRow">
              <div>
                <strong>{{ t("Autosave") }}</strong><small>{{
                  p.auto
                    ? t("Save interval") + " · " + p.auto + " " + t("seconds")
                    : t("Off")
                }}</small>
              </div>
              <button
                @click="
                  query = '';
                  page = 'Files and Storage';
                "
              >
                <Icon name="save" :size="14" />{{ t("Files and Storage") }}
              </button>
            </div>
          </template>
          <template v-if="page === 'Appearance'">
            <div class="optionGroup">
              <h4>{{ t("Theme") }}</h4>
              <div class="themes">
                <button
                  v-for="name in [...Object.keys(palettes), 'Custom']"
                  :key="name"
                  class="themeChoice"
                  :class="{ chosen: p.theme === name }"
                  @click="p.theme = name"
                  :aria-pressed="p.theme === name"
                >
                  <span
                    class="sample"
                    :style="{
                      '--base': (palettes[name] || p.custom)[0],
                      '--pane': (palettes[name] || p.custom)[1],
                      '--track': (palettes[name] || p.custom)[2],
                      '--mark': (palettes[name] || p.custom)[5],
                    }"
                    ><i /><i /><i /><i /></span
                  ><span
                    >{{ name }}
                    <Icon v-if="p.theme === name" name="check" :size="15"
                  /></span>
                </button>
              </div>
            </div>
            <div v-if="p.theme === 'Custom'" class="form">
              <label
                class="optionLine"
                v-for="(key, i) in [
                  'Background',
                  'Panel',
                  'Bar',
                  'Button',
                  'Text',
                  'Accent',
                ]"
                >{{ t(key) }}<input type="color" v-model="p.custom[i]"
              /></label>
            </div>
            <label class="optionLine" v-for="(name, k) in switches"
              >{{ t(name) }}<input type="checkbox" v-model="p[k]"
            /></label>
            <label class="optionLine" v-for="(range, k) in sliders"
              >{{ t(k)
              }}<span
                >{{ p[k]
                }}{{ k === "opacity" || k === "scale" ? "%" : " px" }}</span
              ><input
                type="range"
                :min="range[0]"
                :max="range[1]"
                :disabled="!p.glass && (k === 'opacity' || k === 'blur')"
                v-model.number="p[k]"
            /></label>
          </template>
          <template v-if="page === 'Workspace'"
            ><label v-for="(name, k) in panels" class="optionLine"
              >{{ t(name) }}<input type="checkbox" v-model="p[k]" /></label
            ><label class="optionLine"
              >{{ t("Grid view") }}<span>{{ p.thumb }} px</span
              ><input
                type="range"
                min="50"
                max="140"
                v-model.number="p.thumb" /></label
          ></template>
          <template v-if="page === 'Editors'"
            ><label class="optionLine"
              >{{ t("Snap to grid") }}<input type="checkbox" v-model="p.snap"
            /></label>
            <div class="optionGroup">
              <h4>{{ t("Grid") }}</h4>
              <div class="connected wrap">
                <button
                  v-for="n in [1, 5, 10, 20, 32, 50, 100]"
                  :class="{ active: p.grid === n }"
                  @click="p.grid = n"
                >
                  {{ n }}
                </button>
              </div>
            </div></template
          >
          <div class="noteRow" v-if="page === 'Projects'">
            <div>
              <strong>{{ project?.meta.name || "*.ecb" }}</strong><small>{{
                ui.path || "Schema 1 · UTF-8 JSON"
              }}</small>
            </div>
            <button v-if="project" @click="task(() => copy(ui.path))">
              {{ t(copied ? "Copied" : "Copy path") }}
            </button>
          </div>
          <div v-if="page === 'Files and Storage'" class="optionGroup">
            <h4>{{ t("Autosave") }}</h4>
            <div class="connected wrap">
              <button
                v-for="n in [0, 10, 30, 60, 120]"
                :class="{ active: p.auto === n }"
                @click="p.auto = n"
              >
                {{ n ? n + " " + t("seconds") : t("Off") }}
              </button>
            </div>
          </div>
          <label v-if="page === 'Performance'" class="optionLine"
            >{{ t("Undo") }}<span>{{ p.limit }}</span
            ><input type="range" v-model.number="p.limit" min="5" max="100"
          /></label>
          <template v-if="page === 'Shortcuts'"
            ><div v-for="(key, name) in shortcuts" class="optionLine">
              {{ t(name) }}<kbd>{{ key }}</kbd>
            </div>
            <div class="optionGroup">
              <h4>UI · {{ t("Drawing") }}</h4>
              <div v-for="(key, name) in paintTools" class="optionLine">
                {{ t(name) }}<kbd>{{ key }}</kbd>
              </div>
            </div></template
          >
          <label class="optionLine" v-if="page === 'Engines'"
            >{{ t("Engine")
            }}<select v-model="p.engine">
              <option v-for="v in engines">{{ v }}</option>
            </select></label
          >
          <template v-if="page === 'Rattle and Verification'"
            ><p>Linux x86-64 · Docker Desktop · Rattle 3237c149</p>
            <label
              >{{ t("Trusted local image ID")
              }}<input
                v-model.trim="p.image"
                placeholder="sha256:…"
                @input="result = ''"
            /></label>
            <button
              @click="task(async () => (result = await api.probe(p.image)))"
            >
              {{ t("Check Docker image") }}
            </button>
            <pre>{{ result }}</pre>
            <small
              >Only check trusted contracts. No network · 16 GiB · 15 min.
              Review the build log and assumptions.</small
            ></template
          >
          <template v-if="page === 'AI and MCP'"
            ><div class="noteRow">
              <div>
                <strong>{{ t("Read only") }} · stdio</strong>
                <pre>{{ mcp }}</pre>
              </div>
              <button @click="task(() => copy(mcp))">
                {{ t(copied ? "Copied" : "Copy") }}
              </button>
            </div></template
          >
          <template v-if="page === 'Collaboration'"
            ><label>{{ t("Assignee") }}<input v-model="p.author" /></label
            ><small>Git · .ecb-cache/history</small></template
          >
          <p v-if="page === 'Extensions'">{{ t("Built-in editors only") }}</p>
          <div v-if="page === 'About'" class="noteRow">
            <img src="/mark.svg" width="48" />
            <div>
              <strong>Energy Concept Builder 0.1.0</strong
              ><small>Energy Project by Suharik Studios</small>
            </div>
            <span>Design the game before you build it.</span>
          </div>
        </main>
      </div>
      <footer>
        <span>{{ t(dirty ? "Unsaved changes" : "ECB Settings") }}</span><button
          @click="close"
        >
          {{ t("Cancel") }}</button
        ><button class="primary" @click="save">{{ t("Save") }}</button>
      </footer>
    </section>
  </div>
</template>
<style scoped src="./settings.css"></style>
