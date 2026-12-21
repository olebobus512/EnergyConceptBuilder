import {
  ref,
  reactive,
  computed,
  watch,
  onMounted,
  onUnmounted,
  type Ref,
} from "vue";
import { instance, current, ui, touch, boundary, place } from "./store";
import { prefs, t } from "./preferences";
import { context } from "./contextMenu";
import { uid, type Item } from "./types";
import {
  tools,
  isDrawing,
  makeDrawing,
  distance,
  constrain,
  round,
  erase,
  cuts,
  local,
  nodes,
  encode,
  bounds,
  type Point,
  type Tool,
  type Paint,
} from "./drawing";

export function useDrawing(
  stage: Ref<HTMLElement | undefined>,
  plane: Ref<HTMLElement | undefined>,
  preview: Ref<boolean>,
  layer: Ref<string>,
  view: Ref<string>,
  zoom: Ref<number>,
) {
  const mode = ref<Tool>("Select"),
    paint = reactive<Paint>({
      color: "#f2cd65",
      size: 5,
      opacity: 100,
      filled: false,
      radius: 12,
    });
  const rubber = ref(28),
    points = ref<Point[]>([]),
    cursor = ref<Point>(),
    pointer = ref<number>();
  const editing = ref<{ item: Item; index: number; coords: Point[] }>();
  const active = computed(() => !preview.value && mode.value !== "Select");
  const drawingLayer = computed(() =>
    view.value === "All" ? layer.value : view.value,
  );
  const visible = computed(
    () =>
      current.value?.items.filter(
        (i) => isDrawing(i) && (view.value === "All" || i.layer === view.value),
      ) || [],
  );
  let copied: Item | undefined;
  function copyItem(item: Item) {
    copied = { ...item, properties: { ...item.properties } };
  }
  const draft = computed(() => {
    if (!active.value || !points.value.length || mode.value === "Eraser")
      return;
    const pts =
      mode.value === "Vector" && cursor.value
        ? [...points.value, cursor.value]
        : points.value;
    return makeDrawing(
      mode.value,
      pts,
      paint,
      drawingLayer.value,
      false,
      "draft",
    );
  });
  const masks = computed(() => {
    const map = new Map<string, NonNullable<ReturnType<typeof erase>>>();
    if (mode.value === "Eraser" && points.value.length)
      for (const item of visible.value) {
        const cut = erase(item, points.value, rubber.value);
        if (cut) map.set(item.id, cut);
      }
    return map;
  });
  function cancel() {
    points.value = [];
    cursor.value = undefined;
    editing.value = undefined;
    pointer.value = undefined;
  }
  function choose(value: Tool) {
    cancel();
    mode.value = value;
    if (value !== "Select") ui.item = "";
  }
  function commit(closed = false) {
    if (mode.value === "Vector" && points.value.length < 2) return;
    if (mode.value === "Eraser") {
      const mask = masks.value;
      if (mask.size) {
        boundary();
        for (const item of visible.value) {
          const cut = mask.get(item.id);
          if (cut) item.properties.cuts = JSON.stringify([...cuts(item), cut]);
        }
        touch();
      }
    } else if (points.value.length) {
      const item = makeDrawing(
        mode.value,
        points.value,
        paint,
        drawingLayer.value,
        closed,
      );
      item.label = t(item.properties.shape);
      place(item);
    }
    cancel();
  }
  function position(ev: PointerEvent): Point {
    const box = plane.value!.getBoundingClientRect(),
      scale = (zoom.value * prefs.scale) / 100;
    const fix = (n: number) =>
      prefs.snap &&
      !ev.altKey &&
      !editing.value &&
      !["Eraser", "Brush"].includes(mode.value)
        ? Math.round(n / prefs.grid) * prefs.grid
        : round(n);
    const p: Point = [
      fix((ev.clientX - box.left) / scale - plane.value!.clientLeft),
      fix((ev.clientY - box.top) / scale - plane.value!.clientTop),
    ];
    const pts = points.value;
    if (ev.shiftKey && pts.length && !["Eraser", "Brush"].includes(mode.value))
      return constrain(
        pts[mode.value === "Vector" ? pts.length - 1 : 0],
        p,
        mode.value,
      );
    return p;
  }
  function capture(ev: PointerEvent) {
    pointer.value = ev.pointerId;
    stage.value!.setPointerCapture(ev.pointerId);
  }
  function begin(ev: PointerEvent) {
    if (!active.value) return false;
    ev.preventDefault();
    stage.value?.focus({ preventScroll: true });
    if (pointer.value !== undefined) return true;
    const p = position(ev);
    cursor.value = p;
    ui.item = "";
    if (mode.value === "Vector") {
      const pts = points.value;
      if (pts.length >= 3 && distance(pts[0], p) * zoom.value < 8) commit(true);
      else if (!pts.length || distance(pts[pts.length - 1], p) > 0.5)
        pts.push(p);
    } else {
      points.value = [p];
      capture(ev);
    }
    return true;
  }
  function node(ev: PointerEvent, item: Item, index: number) {
    if (active.value || preview.value || pointer.value !== undefined) return;
    editing.value = { item, index, coords: nodes(item) };
    capture(ev);
  }
  function update(ev: PointerEvent) {
    if (pointer.value !== undefined && ev.pointerId !== pointer.value) return;
    if (!active.value && !editing.value) return;
    const p = position(ev);
    const e = editing.value;
    if (e) {
      e.coords[e.index] = local(e.item, p);
      return;
    }
    cursor.value = p;
    if (pointer.value === undefined) return;
    const pts = points.value;
    if (["Brush", "Eraser"].includes(mode.value)) {
      if (distance(pts[pts.length - 1], p) * zoom.value >= 1) pts.push(p);
    } else points.value = [pts[0], p];
  }
  function display(item: Item) {
    const e = editing.value;
    return e?.item === item
      ? {
          ...item,
          properties: { ...item.properties, points: encode(e.coords, item) },
        }
      : item;
  }
  function end(ev: PointerEvent) {
    if (ev.pointerId !== pointer.value) return;
    update(ev);
    const e = editing.value;
    if (e) {
      const i = e.item;
      boundary();
      if (!i.angle && !i.properties.cuts) {
        const b = bounds(e.coords);
        i.x += b.x;
        i.y += b.y;
        i.w = b.w;
        i.h = b.h;
        i.properties.points = encode(
          e.coords.map(([x, y]) => [x - b.x, y - b.y]),
          i,
        );
      } else i.properties.points = encode(e.coords, i);
      touch();
      cancel();
      return;
    }
    const pts = points.value;
    if (
      ["Brush", "Eraser"].includes(mode.value) ||
      distance(pts[0], pts[1]) >= 1
    )
      commit();
    else cancel();
  }
  function lost(ev: PointerEvent) {
    if (pointer.value === ev.pointerId) cancel();
  }
  function keyboard(ev: KeyboardEvent) {
    if (
      current.value?.kind !== "UI" ||
      preview.value ||
      context.value ||
      ui.dialog ||
      ui.error ||
      ui.busy ||
      (ev.target as HTMLElement)?.matches?.(
        "input,select,textarea,[contenteditable]",
      )
    )
      return;
    const item = instance.value;
    if (ev.ctrlKey && ["KeyC", "KeyD", "KeyV"].includes(ev.code)) {
      const source =
        ev.code === "KeyV"
          ? copied
          : item && isDrawing(item)
            ? item
            : undefined;
      if (source && ev.code === "KeyC") copyItem(source);
      else if (source) {
        choose("Select");
        const offset = prefs.snap ? prefs.grid : 12;
        place({
          ...source,
          id: uid(),
          properties: { ...source.properties },
          x: source.x + offset,
          y: source.y + offset,
        });
      } else if (!active.value) {
        copied = undefined;
        return;
      }
      ev.preventDefault();
      ev.stopImmediatePropagation();
      return;
    }
    if (active.value && ev.key === "Delete" && !item) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      return;
    }
    const isPath = mode.value === "Vector" && points.value.length > 0;
    if (ev.key === "Escape" && (active.value || editing.value)) {
      if (points.value.length || editing.value) cancel();
      else choose("Select");
    } else if (isPath && ev.key === "Enter") commit();
    else if (
      isPath &&
      (ev.key === "Backspace" || (ev.ctrlKey && ev.code === "KeyZ"))
    )
      points.value.pop();
    else if (
      !ev.ctrlKey &&
      !ev.altKey &&
      !ev.metaKey &&
      ev.code.startsWith("Key")
    ) {
      const match = (Object.keys(tools) as Tool[]).find(
        (k) => "Key" + tools[k] === ev.code,
      );
      if (!match) return;
      choose(match);
    } else return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
  }
  watch(preview, () => choose("Select"));
  watch(current, cancel);
  onMounted(() => window.addEventListener("keydown", keyboard, true));
  onUnmounted(() => window.removeEventListener("keydown", keyboard, true));
  return {
    mode,
    visible,
    copyItem,
    get copied() {
      return copied;
    },
    paint,
    rubber,
    points,
    cursor,
    active,
    draft,
    masks,
    choose,
    commit,
    cancel,
    begin,
    node,
    update,
    end,
    lost,
    display,
    pointer,
  };
}
