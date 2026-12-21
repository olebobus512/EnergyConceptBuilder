import { reactive, ref, computed, watch } from "vue";
import { api } from "./api";
import {
  entity,
  uid,
  type Entity,
  type Opened,
  type Analysis,
  type Project,
  type Item,
  type Report,
} from "./types";
import { prefs } from "./preferences";
export const ui = reactive({
  dialog: "",
  settingsPage: "",
  error: "",
  busy: false,
  path: "",
  active: "",
  tab: "Content",
  search: "",
  item: "",
  focus: "",
  checking: false,
  logs: [] as string[],
  selected: [] as string[],
  tabs: [] as string[],
  editor: "Object",
  field: "",
  create: "Object",
  parent: null as string | null,
});
export const project = ref<Project>(),
  reports = ref<Report[]>([]),
  analysis = ref<Analysis>({ edges: [], issues: [], inherited: {} });
export const all = computed(() => project.value?.entities || []),
  current = computed(() => get(ui.active)),
  instance = computed(() => current.value?.items.find((i) => i.id === ui.item));
const lookup = computed(() => new Map(all.value.map((e) => [e.id, e])));
export const get = (id?: string | null): Entity | undefined =>
  id ? lookup.value.get(id) : undefined;
export const targets = computed(() =>
  all.value.flatMap((e) => [
    { id: e.id, label: e.name, owner: e.id, hint: e.description },
    ...[...e.fields, ...e.rules].map((f) => ({
      id: f.id,
      label: e.name + " › " + f.name,
      owner: e.id,
      hint: f.description,
    })),
  ]),
);
const byTarget = computed(() => new Map(targets.value.map((t) => [t.id, t])));
export const target = (id: string) => byTarget.value.get(id);
export const incoming = (id: string) =>
  analysis.value.edges.filter((l) => target(l.to)?.owner === id);
export function log(msg: string) {
  ui.logs.unshift(new Date().toLocaleTimeString() + "   " + msg);
  ui.logs.splice(100);
}
export function fail(e: unknown) {
  ui.error = String(e);
  log(String(e));
}
export async function task(fn: () => Promise<unknown>) {
  if (ui.busy) return;
  ui.busy = true;
  try {
    await fn();
  } catch (e) {
    fail(e);
  } finally {
    ui.busy = false;
  }
}
export function panel(name: string) {
  prefs.browser = true;
  ui.tab = name;
}
export function select(id: string, mode?: string) {
  const dest = target(id);
  const e = get(dest?.owner || id);
  if (!e) return;
  ui.active = e.id;
  ui.item = "";
  ui.selected = [e.id];
  ui.editor =
    mode ||
    (["Map", "UI", "Asset", "Logic", "Document"].includes(e.kind)
      ? e.kind
      : "Object");
  if (!ui.tabs.includes(e.id)) ui.tabs.push(e.id);
  if (e.id !== id) {
    if (e.rules.some((r) => r.id === id)) ui.editor = "Logic";
    highlight(id);
  }
}
export function highlight(field: string) {
  ui.focus = field;
  prefs.inspector = true;
  if (field === "Logic" || field === "Rattle") ui.editor = field;
  setTimeout(() => {
    const el = document.getElementById(field);
    el?.closest("details")?.setAttribute("open", "");
    el?.scrollIntoView({ block: "nearest" });
    el?.animate(
      [{ background: "#f2cd6555" }, { background: "transparent" }],
      800,
    );
  }, 60);
}
export function closeTab(id: string) {
  ui.tabs = ui.tabs.filter((x) => x !== id);
  if (ui.active === id) {
    ui.active = "";
    select(ui.tabs.at(-1) || "");
  }
}
const prev = ref<string[]>([]),
  future = ref<string[]>([]),
  saved = ref(""),
  snapshot = () => JSON.stringify(project.value);
export const dirty = computed(
    () => !!project.value && snapshot() !== saved.value,
  ),
  canUndo = computed(() => prev.value.length > 0),
  canRedo = computed(() => future.value.length > 0);
let last = "",
  skip = false,
  stamp = 0,
  timer = 0,
  seq = 0;
export function boundary() {
  stamp = 0;
}
export function restore(s: string) {
  skip = true;
  ui.item = "";
  project.value = JSON.parse(s);
  last = s;
  skip = false;
  boundary();
  ui.tabs = ui.tabs.filter((id) => get(id));
  ui.selected = ui.selected.filter((id) => get(id));
  if (!current.value) {
    ui.active = "";
    select(all.value[0]?.id || "");
  }
  schedule();
}
export function undo() {
  const s = prev.value.pop();
  if (s) {
    future.value.push(last);
    restore(s);
  }
}
export function redo() {
  const s = future.value.pop();
  if (s) {
    prev.value.push(last);
    restore(s);
  }
}
export function settings(page = "General") {
  ui.settingsPage = page;
  ui.dialog = "settings";
}
export function markClosed() {
  if (localStorage.getItem("ecb.open") === ui.path)
    localStorage.removeItem("ecb.open");
}
watch(
  () => ui.path,
  (path, old) => {
    if (path) localStorage.setItem("ecb.open", path);
    else if (localStorage.getItem("ecb.open") === old)
      localStorage.removeItem("ecb.open");
  },
  { flush: "sync" },
);
export function load(result: Opened) {
  copied = [];
  hasCopy.value = false;
  ui.item = "";
  ui.path = result.path;
  ui.tabs = [];
  ui.active = "";
  ui.selected = [];
  ui.logs = [];
  ui.dialog = "";
  ui.search = "";
  ui.tab = "Content";
  reports.value = [];
  prev.value = [];
  future.value = [];
  restore(JSON.stringify(result.project));
  saved.value = snapshot();
  select(all.value.find((e) => e.kind === "Map")?.id || all.value[0]?.id || "");
  log(result.path);
}
export async function analyze() {
  const p = project.value;
  if (!p) return;
  const n = ++seq;
  try {
    const [v, r] = await Promise.all([api.analyze(p), api.reports(p)]);
    if (n === seq) {
      for (const report of r)
        if (report.status === "Outdated")
          v.issues.push({
            id: report.id,
            field: "Rattle",
            level: "Warning",
            message: "Outdated · review contract and dependencies",
          });
      analysis.value = v;
      reports.value = r;
    }
  } catch (e) {
    fail(e);
  }
}
function schedule() {
  clearTimeout(timer);
  timer = window.setTimeout(analyze, 300);
}
watch(
  project,
  () => {
    if (skip || !project.value) return;
    if (last && Date.now() - stamp > 550) {
      prev.value.push(last);
      while (
        prev.value.length >
        Math.max(1, Math.min(prefs.limit, Math.floor(32000000 / last.length)))
      )
        prev.value.shift();
    }
    stamp = Date.now();
    future.value = [];
    last = snapshot();
    schedule();
  },
  { deep: true, flush: "sync" },
);
let writing: Promise<void> | undefined,
  failedSnapshot = "";
export async function save() {
  if (writing) await writing;
  if (!project.value || !dirty.value) return;
  const s = snapshot();
  writing = api
    .save(JSON.parse(s))
    .then(() => {
      failedSnapshot = "";
      saved.value = s;
      log("Saved · " + ui.path);
    })
    .catch((e) => {
      failedSnapshot = s;
      throw e;
    })
    .finally(() => (writing = undefined));
  await writing;
}
setInterval(() => {
  if (
    prefs.auto &&
    dirty.value &&
    last !== failedSnapshot &&
    !ui.busy &&
    !ui.error &&
    Date.now() - stamp > prefs.auto * 1000
  )
    save().catch(fail);
}, 1000);
export function touch() {
  if (current.value) current.value.modified = Date.now();
}
export function create(kind: string, parent: string | null = null) {
  ui.parent = parent;
  ui.create = kind;
  ui.dialog = "create";
}
export function add(name: string, kind = ui.create, parent = ui.parent) {
  const e = entity(name, kind, parent);
  e.owner = prefs.author;
  boundary();
  all.value.push(e);
  select(e.id);
  ui.dialog = "";
}
export function reparent(ids: string[], parent: string | null) {
  let p = get(parent);
  while (p) {
    if (ids.includes(p.id)) return;
    p = get(p.parent);
  }
  boundary();
  for (const id of ids) {
    const e = get(id);
    if (e) {
      e.parent = parent;
      e.modified = Date.now();
    }
  }
}
let copied: Entity[] = [];
export const hasCopy = ref(false);
export function copy() {
  copied = JSON.parse(
    JSON.stringify(all.value.filter((e) => ui.selected.includes(e.id))),
  );
  hasCopy.value = !!copied.length;
}
export function paste(parent?: string | null) {
  const map = new Map<string, string>();
  for (const e of copied)
    for (const f of [e, ...e.fields, ...e.rules, ...e.items])
      map.set(f.id, uid());
  const list: Entity[] = JSON.parse(
    JSON.stringify(copied).replace(/[0-9a-f-]{36}/g, (k) => map.get(k) || k),
  );
  boundary();
  for (const e of list) {
    e.name += " · Copy";
    e.created = e.modified = Date.now();
    if (parent !== undefined && !list.some((c) => c.id === e.parent))
      e.parent = parent;
    if (!get(e.parent) && !list.some((c) => c.id === e.parent)) e.parent = null;
    all.value.push(e);
  }
  if (list.length) select(list[0].id);
}
export function remove() {
  boundary();
  const ids = ui.selected;
  for (const e of all.value) {
    if (e.parent && ids.includes(e.parent)) e.parent = null;
  }
  project.value!.entities = all.value.filter((e) => !ids.includes(e.id));
  for (const id of ids) closeTab(id);
  ui.selected = [];
  ui.dialog = "";
}
export async function importFiles() {
  const list = await api.assets();
  if (list.length) {
    boundary();
    all.value.push(...list);
    panel("Content");
    select(list[0].id);
  }
}
export function place(item: Item) {
  boundary();
  current.value?.items.push(item);
  ui.item = item.id;
  touch();
  prefs.inspector = true;
}
