import { isDrawing } from "./drawing";
import { nextTick } from "vue";
import { type Entity, type Item, uid } from "./types";
import { t, prefs } from "./preferences";
import { command as c, showMenu, clipboard, type Entries } from "./contextMenu";
import {
  current,
  create,
  copy,
  paste,
  hasCopy,
  select,
  highlight,
  ui,
  closeTab,
  get,
  boundary,
  place,
  touch,
  settings,
  task,
  importFiles,
  panel,
  analyze,
} from "./store";
export function focusName() {
  ui.item = "";
  highlight("General");
  nextTick(() => {
    const el = document.querySelector<HTMLInputElement>("#General input.grow");
    el?.select();
  });
}
export function treeActions(parent: string | null): Entries {
  return [
    c("New object", "plus", () => create("Object", parent)),
    c("New category", "Category", () => create("Category", parent)),
    c("New map", "Map", () => create("Map", parent)),
    c("New screen", "UI", () => create("UI", parent)),
    c("Paste", "paste", () => paste(parent), !hasCopy.value, "Ctrl V"),
  ];
}
export function entityMenu(
  ev: MouseEvent,
  e: Entity,
  more: Entries = [],
  multi = false,
) {
  if (!e) return;
  const ids = multi && ui.selected.includes(e.id) ? [...ui.selected] : [e.id];
  if (multi) ui.selected = ids;
  const useSelection = () => (ui.selected = [...ids]);
  const parent = e.kind === "Category" ? e.id : e.parent;
  showMenu(ev, e.name + (ids.length > 1 ? " · " + ids.length : ""), [
    c("Open", e.kind, () => select(e.id)),
    c(
      "Rename",
      "edit",
      () => {
        select(e.id);
        focusName();
      },
      false,
      "F2",
    ),
    c(
      e.star ? "Remove from favorites" : "Add to favorites",
      e.star ? "fav" : "star",
      () => {
        boundary();
        e.star = !e.star;
        e.modified = Date.now();
      },
    ),
    ...more,
    null,
    ...(e.kind === "Category"
      ? treeActions(parent)
      : multi
        ? [
            c("New object", "plus", () => create("Object", parent)),
            c("Paste", "paste", () => paste(parent), !hasCopy.value, "Ctrl V"),
          ]
        : []),
    c(
      "Copy",
      "copy",
      () => {
        useSelection();
        copy();
      },
      false,
      "Ctrl C",
    ),
    c(
      "Duplicate",
      "duplicate",
      () => {
        useSelection();
        copy();
        paste();
      },
      false,
      "Ctrl D",
    ),
    c("Copy link", "link", () => clipboard("[[" + e.id + "]]")),
    c("Copy name", "copy", () => clipboard(e.name)),
    ...(e.file ? [c("Copy path", "Category", () => clipboard(e.file))] : []),
    null,
    c("Graph", "Graph", () => select(e.id, "Graph")),
    c("Export", "export", () => {
      select(e.id);
      ui.dialog = "export";
    }),
    null,
    c(
      "Delete",
      "delete",
      () => {
        useSelection();
        ui.dialog = "delete";
      },
      false,
      "Del",
      true,
    ),
  ]);
}
export function tabMenu(ev: MouseEvent, id: string) {
  const e = get(id);
  if (!e) return;
  showMenu(ev, e.name, [
    c("Open", e.kind, () => select(id)),
    c("Rename", "edit", () => {
      select(id);
      focusName();
    }),
    c("Copy link", "link", () => clipboard("[[" + id + "]]")),
    null,
    c("Close tab", "close", () => closeTab(id)),
    c(
      "Close others",
      "list",
      () => {
        ui.tabs = [id];
        select(id);
      },
      ui.tabs.length === 1,
    ),
    c("Close all", "close", () => {
      ui.tabs = [];
      ui.active = "";
      ui.item = "";
      ui.selected = [];
    }),
  ]);
}
export function inspectMenu(ev: MouseEvent) {
  const e = current.value;
  const root = ev.currentTarget as HTMLElement;
  const section = (ev.target as Element).closest("details");
  const toggle = (open: boolean) =>
    root.querySelectorAll("details").forEach((d) => (d.open = open));
  const items: Entries = [
    c("Expand all", "expand", () => toggle(true)),
    c("Collapse all", "collapse", () => toggle(false)),
  ];
  if (section)
    items.unshift(
      c(
        section.open ? "Collapse" : "Expand",
        section.open ? "collapse" : "expand",
        () => (section.open = !section.open),
      ),
    );
  if (e)
    items.push(
      null,
      c("Rename", "edit", focusName, false, "F2"),
      c("Copy name", "copy", () => clipboard(e.name)),
      c("Copy link", "link", () => clipboard("[[" + e.id + "]]")),
      c("History", "history", () => {
        ui.item = "";
        highlight("History");
      }),
    );
  items.push(
    null,
    c("Close panel", "hide", () => (prefs.inspector = false)),
  );
  showMenu(ev, t("Inspector"), items);
}
export function logMenu(ev: MouseEvent, line?: string, lines = ui.logs) {
  showMenu(ev, t("Log"), [
    ...(line ? [c("Copy line", "copy", () => clipboard(line))] : []),
    c("Copy all", "copy", () => clipboard(lines.join("\n")), !lines.length),
    c("Clear", "delete", () => (ui.logs = []), !ui.logs.length),
    c("Hide", "hide", () => {
      if ((ev.target as Element).closest(".console")) prefs.console = false;
      else prefs.browser = false;
    }),
  ]);
}
export function browserMenu(
  ev: MouseEvent,
  list: boolean,
  toggle: () => void,
  clear: () => void,
) {
  showMenu(ev, t(ui.tab), [
    ...(ui.tab === "Content"
      ? [
          c("Import", "import", () => task(importFiles)),
          c("New folder", "Category", () => create("Category")),
          c(list ? "Grid view" : "List view", list ? "grid" : "list", toggle),
          c("Clear filter", "reset", clear),
        ]
      : []),
    ...(ui.tab === "Problems" ? [c("Validate", "validate", analyze)] : []),
    ...(ui.tab === "Verification"
      ? [
          c("Rattle and Verification", "Verification", () =>
            settings("Rattle and Verification"),
          ),
        ]
      : []),
    ...["Content", "Problems", "Output", "Verification"]
      .filter((k) => k !== ui.tab)
      .map((k) => c(k, "go", () => panel(k))),
    null,
    c("Close panel", "hide", () => (prefs.browser = false)),
  ]);
}
export function placementMenu(
  ev: MouseEvent,
  item: Item,
  copyInstance?: () => void,
) {
  const e = current.value;
  if (!e) return;
  const arr = e.items,
    i = arr.indexOf(item);
  if (i === -1) return;
  ui.item = item.id;
  function edit(fn: () => void) {
    boundary();
    fn();
    touch();
  }
  const step = prefs.snap ? prefs.grid : 12;
  showMenu(ev, item.label || item.kind, [
    c("Open in inspector", "tune", () => (prefs.inspector = true)),
    ...(isDrawing(item) && item.properties.cuts
      ? [
          c("Restore erased areas", "reset", () =>
            edit(() => {
              delete item.properties.cuts;
            }),
          ),
        ]
      : []),
    ...(item.target
      ? [
          c(
            "Open definition",
            "go",
            () => select(item.target!),
            !get(item.target),
          ),
        ]
      : []),
    ...(copyInstance ? [c("Copy", "copy", copyInstance)] : []),
    c("Duplicate", "duplicate", () =>
      place({
        ...item,
        properties: { ...item.properties },
        id: uid(),
        x: item.x + step,
        y: item.y + step,
      }),
    ),
    c("Rotate 90°", "rotate", () =>
      edit(() => (item.angle = (item.angle + 90) % 360)),
    ),
    c(
      "Bring forward",
      "up",
      () => edit(() => arr.splice(i + 1, 0, ...arr.splice(i, 1))),
      i === arr.length - 1,
    ),
    c(
      "Send backward",
      "lower",
      () => edit(() => arr.splice(i - 1, 0, ...arr.splice(i, 1))),
      i === 0,
    ),
    null,
    c(
      "Delete",
      "delete",
      () =>
        edit(() => {
          arr.splice(i, 1);
          ui.item = "";
        }),
      false,
      "Del",
      true,
    ),
  ]);
}
