import { uid, type Item } from "./types";
export const tools = {
  Select: "V",
  Brush: "B",
  Eraser: "E",
  Vector: "P",
  Line: "L",
  Rectangle: "R",
  Ellipse: "O",
  Arrow: "A",
};
export type Tool = keyof typeof tools;
export type Point = [number, number];
export interface Paint {
  color: string;
  size: number;
  opacity: number;
  filled: boolean;
  radius: number;
}
export interface Cut {
  d: string;
  size: number;
  w: number;
  h: number;
}
export const isDrawing = (i: Item) =>
  i.kind === "Drawing" && Object.hasOwn(tools, i.properties.shape);
export const canFill = (shape: string) =>
  ["Rectangle", "Ellipse", "Vector"].includes(shape);
export const hasNodes = (shape: string) =>
  ["Line", "Arrow", "Vector"].includes(shape);
export const round = (v: number) => Math.round(v * 100) / 100;
export const distance = (a: Point, b: Point) =>
  Math.hypot(b[0] - a[0], b[1] - a[1]);
export function constrain(a: Point, b: Point, shape: Tool): Point {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    m = Math.max(Math.abs(dx), Math.abs(dy));
  if (shape === "Rectangle" || shape === "Ellipse")
    return [a[0] + (dx < 0 ? -m : m), a[1] + (dy < 0 ? -m : m)];
  const angle = (Math.round((Math.atan2(dy, dx) * 4) / Math.PI) * Math.PI) / 4;
  return [
    a[0] + distance(a, b) * Math.cos(angle),
    a[1] + distance(a, b) * Math.sin(angle),
  ];
}
export function bounds(points: Point[]) {
  let x = Infinity,
    y = Infinity,
    r = -Infinity,
    b = -Infinity;
  for (const [a, c] of points) {
    x = Math.min(x, a);
    y = Math.min(y, c);
    r = Math.max(r, a);
    b = Math.max(b, c);
  }
  return { x, y, w: Math.max(1, r - x), h: Math.max(1, b - y) };
}
export function local(i: Item, [x, y]: Point): Point {
  const a = (-i.angle * Math.PI) / 180,
    dx = x - i.x - i.w / 2,
    dy = y - i.y - i.h / 2;
  return [
    round(dx * Math.cos(a) - dy * Math.sin(a) + i.w / 2),
    round(dx * Math.sin(a) + dy * Math.cos(a) + i.h / 2),
  ];
}
export function encode(points: Point[], i: Pick<Item, "w" | "h">) {
  return JSON.stringify(
    points.map(([x, y]) => [
      Math.round((x * 100000) / i.w),
      Math.round((y * 100000) / i.h),
    ]),
  );
}
export function nodes(i: Item): Point[] {
  try {
    const arr = JSON.parse(i.properties.points);
    if (
      Array.isArray(arr) &&
      arr.every(
        (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite),
      )
    )
      return arr.map(([x, y]) => [
        round((x * i.w) / 100000),
        round((y * i.h) / 100000),
      ]);
  } catch {}
  return [];
}
export function makeDrawing(
  shape: Tool,
  points: Point[],
  paint: Paint,
  layer: string,
  closed = false,
  id: string = uid(),
): Item {
  const box = bounds(points);
  return {
    id,
    kind: "Drawing",
    label: shape,
    target: null,
    layer,
    ...box,
    angle: 0,
    color: paint.color,
    properties: {
      shape,
      points: encode(
        points.map(([x, y]) => [x - box.x, y - box.y]),
        box,
      ),
      size: String(paint.size),
      opacity: String(paint.opacity),
      radius: String(paint.radius),
      filled: String(canFill(shape) && paint.filled),
      closed: String(closed),
    },
  };
}
// Keep curves smooth while retaining the end of the stroke and single clicks.
export function stroke(points: Point[], smooth = false) {
  if (!points.length) return "";
  const last = points[points.length - 1];
  let d = "M" + points[0];
  if (points.length === 1) return d + "l0 0";
  if (!smooth || points.length === 2)
    return d + "L" + points.slice(1).join(" ");
  for (let n = 1; n < points.length - 1; n++) {
    const a = points[n],
      b = points[n + 1];
    d +=
      "Q" + a + " " + round((a[0] + b[0]) / 2) + "," + round((a[1] + b[1]) / 2);
  }
  return d + "L" + last;
}
export function path(i: Item, points = nodes(i)) {
  const { shape, closed, size } = i.properties;
  if (shape === "Arrow" && points.length === 2) {
    const [a, b] = points,
      theta = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const len = Math.min(distance(a, b) * 0.45, Math.max(10, Number(size) * 3));
    const tip = (angle: number) => [
      b[0] - Math.cos(angle) * len,
      b[1] - Math.sin(angle) * len,
    ];
    return (
      stroke(points) +
      "M" +
      tip(theta - 0.55) +
      "L" +
      b +
      "L" +
      tip(theta + 0.55)
    );
  }
  return (
    stroke(points, shape === "Brush") +
    (shape === "Vector" && closed === "true" ? "Z" : "")
  );
}
export function cuts(i: Item): Cut[] {
  try {
    const list = JSON.parse(i.properties.cuts || "[]");
    if (Array.isArray(list))
      return list.filter(
        (c) => c && typeof c.d === "string" && c.w > 0 && c.h > 0 && c.size > 0,
      );
  } catch {}
  return [];
}
export function erase(i: Item, points: Point[], size: number): Cut | undefined {
  if (!points.length) return;
  const localPoints = points.map((p) => local(i, p));
  const b = bounds(localPoints),
    r = (size + Number(i.properties.size)) / 2;
  if (b.x > i.w + r || b.y > i.h + r || b.x + b.w < -r || b.y + b.h < -r)
    return;
  return { d: stroke(localPoints, true), size, w: i.w, h: i.h };
}
