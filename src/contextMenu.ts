import { shallowRef } from "vue";
import { t } from "./preferences";
export type Command = {
  label: string;
  icon: string;
  run: () => unknown;
  disabled: boolean;
  shortcut: string;
  danger: boolean;
};
export type Entries = (Command | null)[];
export const context = shallowRef<{
  x: number;
  y: number;
  title: string;
  items: Entries;
}>();
export function command(
  label: string,
  icon: string,
  run: () => unknown,
  disabled = false,
  shortcut = "",
  danger = false,
): Command {
  return { label: t(label), icon, run, disabled, shortcut, danger };
}
export function clipboard(value: string) {
  return navigator.clipboard.writeText(value);
}
export function showMenu(ev: MouseEvent, title: string, items: Entries) {
  ev.preventDefault();
  ev.stopPropagation();
  const owner =
    ev.target instanceof HTMLElement
      ? ev.target
      : (document.activeElement as HTMLElement | null);
  const rect = owner?.getBoundingClientRect();
  const keyboard = ev.clientX === 0 && ev.clientY === 0 && !!rect;
  context.value = {
    x: keyboard ? rect.left : ev.clientX,
    y: keyboard ? rect.bottom : ev.clientY,
    title,
    items,
  };
}
export function dismiss() {
  context.value = undefined;
}
function editText(
  ev: MouseEvent,
  field: HTMLInputElement | HTMLTextAreaElement,
) {
  const start = field.selectionStart ?? 0,
    end = field.selectionEnd ?? field.value.length;
  const selection = field.value.slice(start, end);
  const locked = field.readOnly || field.disabled;
  const replace = (text: string) => {
    if (locked || !field.isConnected) return;
    field.focus({ preventScroll: true });
    if (field.selectionStart !== null) {
      field.setSelectionRange(start, end);
      if (text && document.execCommand("insertText", false, text)) return;
      field.setRangeText(text, start, end, "end");
    } else field.value = text;
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
  };
  showMenu(
    ev,
    field.getAttribute("aria-label") || field.placeholder || t("Edit text"),
    [
      command(
        "Cut",
        "cut",
        async () => {
          await clipboard(selection);
          replace("");
        },
        locked || !selection,
        "Ctrl X",
      ),
      command("Copy", "copy", () => clipboard(selection), !selection, "Ctrl C"),
      command(
        "Paste",
        "paste",
        async () => {
          const text = await navigator.clipboard.readText();
          if (text) replace(text);
        },
        locked,
        "Ctrl V",
      ),
      command(
        "Delete",
        "delete",
        () => replace(""),
        locked || !selection,
        "Del",
      ),
      null,
      command("Copy all", "copy", () => clipboard(field.value), !field.value),
      command(
        "Select all",
        "selectAll",
        () => {
          field.focus();
          field.select();
        },
        !field.value,
        "Ctrl A",
      ),
      ...(field.closest(".description")
        ? [command("Insert reference", "link", () => replace("@"), locked)]
        : []),
      command(
        "Clear",
        "close",
        () => {
          field.value = "";
          field.dispatchEvent(new Event("input", { bubbles: true }));
          field.dispatchEvent(new Event("change", { bubbles: true }));
        },
        locked || !field.value,
      ),
    ],
  );
}
export function controlMenu(ev: MouseEvent) {
  const field = ev.target;
  if (!(field instanceof Element)) return;
  if (field.closest(".ctx")) {
    ev.preventDefault();
    ev.stopPropagation();
    return;
  }
  if (
    field instanceof HTMLTextAreaElement ||
    (field instanceof HTMLInputElement &&
      ["text", "number", "search", "url", "email", "tel"].includes(field.type))
  ) {
    editText(ev, field);
    return;
  }
  if (field instanceof HTMLSelectElement && !field.disabled) {
    showMenu(
      ev,
      field.title || t("Select"),
      Array.from(field.options, (opt, i) => ({
        ...command(
          "",
          "",
          () => {
            field.selectedIndex = i;
            field.dispatchEvent(new Event("change", { bubbles: true }));
          },
          opt.disabled,
        ),
        label: opt.text || "—",
        icon: opt.selected ? "check" : "",
      })),
    );
    return;
  }
  if (field instanceof HTMLInputElement && !field.disabled) {
    if (field.type === "checkbox")
      showMenu(ev, field.closest("label")?.innerText || "", [
        command(field.checked ? "Disable" : "Enable", "check", () =>
          field.click(),
        ),
      ]);
    if (field.type === "color")
      showMenu(ev, field.value, [
        command("Select color", "palette", () => field.click()),
        command("Copy value", "copy", () => clipboard(field.value)),
      ]);
    if (field.type === "range")
      showMenu(ev, field.value, [
        command("Copy value", "copy", () => clipboard(field.value)),
        ...[field.min, field.max].filter(Boolean).map((n) =>
          command(n, "tune", () => {
            field.value = n;
            field.dispatchEvent(new Event("input", { bubbles: true }));
          }),
        ),
      ]);
  }
}
