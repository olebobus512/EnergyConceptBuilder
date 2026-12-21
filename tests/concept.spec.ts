import { test, expect } from "@playwright/test";
import { entity, emptyMeta } from "../src/types";
const base = entity("Square", "Map", null);
const obj = entity("Gate", "Object", null);
const category = entity("Items", "Category", null);
obj.parent = category.id;
const project = {
  meta: { ...emptyMeta(), name: "Sample" },
  entities: [category, obj, base],
};
test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    ({ project }) => {
      let saved = project;
      Object.assign(window, {
        __TAURI_INTERNALS__: {
          metadata: { currentWindow: { label: "main" } },
          transformCallback: () => 0,
          invoke: async (cmd: string, payload: any) => {
            if (cmd !== "request") return 0;
            switch (payload.op) {
              case "startup":
                return null;
              case "recent":
              case "reports":
                return [];
              case "folder":
                return "C:/example";
              case "create":
              case "open":
                return { path: "Sample.ecb", project: structuredClone(saved) };
              case "save":
                saved = structuredClone(payload.args.project);
                return;
              case "analyze":
                return { edges: [], issues: [], inherited: {} };
              default:
                throw Error(payload.op);
            }
          },
        },
      });
    },
    { project },
  );
  await page.goto("/");
});
test("Manager, preferences and RTL", async ({ page }) => {
  await page.screenshot({ path: "test-results/manager.png" });
  await page.getByText("Settings", { exact: true }).click();
  await page.locator(".settings").getByText("עברית", { exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});
test("Create, reference, rename, map placement, undo, redo, save and reopen", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.getByText("New project").click();
  await page.locator("form input").first().fill("Sample");
  await page.getByText("Choose folder").click();
  await page.locator("form .primary").click();
  await page.locator(".treeRow").filter({ hasText: "Gate" }).click();
  await page.locator(".sheet textarea").first().fill("Visit @Squ");
  await page.locator(".suggestions button").first().click();
  await expect(page.locator(".sheet .link").first()).toContainText("Square");
  await page.locator(".sheet .link").first().click();
  await page.locator("#General input.grow").fill("Market");
  await page.locator(".canvas select.grow").selectOption({ label: "Gate" });
  await page.locator(".canvas .soft").click();
  await expect(page.locator(".placement")).toHaveCount(1);
  await page.screenshot({ path: "test-results/work.png" });
  await page.keyboard.press("Control+z");
  await expect(page.locator(".placement")).toHaveCount(0);
  await page.keyboard.press("Control+y");
  await expect(page.locator(".placement")).toHaveCount(1);
  await page.keyboard.press("Control+s");
  await page.locator("footer button").click();
  await page.getByText("Open project").click();
  await expect(page.locator(".placement")).toHaveCount(1);
  await page.locator(".treeRow").filter({ hasText: "Gate" }).click();
  await expect(page.locator(".sheet .link").first()).toContainText("Market");
  expect(errors).toEqual([]);
});
test("Nested creation and typed properties", async ({ page }) => {
  await page.getByText("Open project").click();
  await page.locator(".treeRow").filter({ hasText: "Items" }).click();
  await page.locator(".head button.soft").click();
  await page.locator("form input").fill("Door");
  await page.locator("form .primary").click();
  await page.locator("#Properties button.soft").click();
  await page.locator("#Properties .field input").first().fill("Cost");
  await page
    .locator("#Properties .field select")
    .first()
    .selectOption("Integer");
  await page.locator("#Properties .field input[placeholder=Value]").fill("17");
  await expect(
    page.locator(".sheet .field input[placeholder=Value]"),
  ).toHaveValue("17");
  await page.locator(".modes [title=Graph]").click();
  await expect(page.locator(".dots text")).toHaveCount(4);
});
test("Russian desktop layout and resizing", async ({ page }) => {
  await page.getByText("Settings", { exact: true }).click();
  await page.locator(".settings").getByText("Русский", { exact: true }).click();
  await page.getByText("Внешний вид").click();
  await page.screenshot({ path: "test-results/settings.png" });
  await page.locator(".settings footer .primary").click();
  await page.getByText("Открыть проект").click();
  for (const [width, height] of [
    [1920, 990],
    [1000, 660],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    await page.screenshot({ path: "test-results/ru" + width + ".png" });
    await expect(page.locator(".menuBar")).toHaveCSS("height", "44px");
    await expect(page.locator(".stage")).toBeVisible();
  }
});
test("Settings preview, search, scoped reset, save, cancel and escape", async ({
  page,
}) => {
  const settings = page.locator(".settings"),
    open = () => page.getByText("Settings", { exact: true }).click();
  await open();
  await settings.getByText("Русский", { exact: true }).click();
  await page.waitForTimeout(220);
  await page.screenshot({ path: "test-results/general.png" });
  await settings.getByText("Отмена", { exact: true }).click();
  await open();
  await settings.locator("input[type=search]").fill("blur");
  await expect(settings.locator("nav button")).toHaveCount(1);
  await settings.locator(".themeChoice").filter({ hasText: "Ocean" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "Ocean");
  await page.keyboard.press("Escape");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "AMOLED");
  await open();
  await settings.locator("nav button").nth(1).click();
  await settings.locator(".themeChoice").filter({ hasText: "Ocean" }).click();
  await settings.locator("nav button").first().click();
  await settings.getByText("Reopen last project").click();
  await settings.locator(".sectionReset").click();
  await settings.locator("footer .primary").click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "Ocean");
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem("ecb1")!).reopen),
  ).toBe(false);
});
test("Context menu targets, actions, keyboard, clipboard fields and canvas", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const menu = page.locator(".ctx"),
    action = (label: string) => menu.getByText(label, { exact: true }).click();
  const right = async (sel: string) => {
    await page.locator(sel).first().click({ button: "right" });
    await expect(menu).toBeVisible();
  };
  await right(".hero");
  await action("New project");
  await right(".dialog h2");
  await action("Cancel");
  await right(".hero");
  await action("Settings");
  await right(".settings nav button:nth-child(2)");
  await action("Open section");
  await expect(page.locator(".settings .themeChoice").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await right(".hero");
  await action("Open project");
  await right(".treeRow:has-text('Gate')");
  await action("Rename");
  await expect(page.locator("#General input.grow")).toBeFocused();
  await page.keyboard.type("Portal");
  await right(".treeRow:has-text('Portal')");
  await action("Duplicate");
  await expect(page.locator(".treeRow")).toHaveCount(4);
  await right(".tab:has-text('Portal · Copy')");
  await action("Close tab");
  await page.locator(".treeRow:has-text('Square')").click();
  await right(".stage");
  await action("Zone");
  await right(".placement");
  await action("Duplicate");
  await expect(page.locator(".placement")).toHaveCount(2);
  await page.locator(".placement").last().click({ button: "right" });
  await action("Rotate 90°");
  await expect(page.locator(".placement").last()).toHaveAttribute(
    "style",
    /rotate\(90deg\)/,
  );
  await right(".inspector .head");
  await action("Delete");
  await expect(page.locator(".placement")).toHaveCount(1);
  await right(".placement");
  await action("Copy");
  await page
    .locator(".stage")
    .click({ button: "right", position: { x: 40, y: 40 } });
  await action("Paste here");
  await expect(page.locator(".placement")).toHaveCount(2);
  await right(".gallery");
  await action("List view");
  await expect(page.locator(".dock .stack")).toBeVisible();
  await right(".console .logLine");
  await page.keyboard.press("ArrowDown");
  await expect(menu.locator(".focused")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await page.locator(".treeRow:has-text('Portal')").first().click();
  await page.locator(".titleinput").fill("Edited");
  await right(".titleinput");
  await action("Select all");
  expect(
    await page
      .locator(".titleinput")
      .evaluate((e: HTMLInputElement) => e.selectionEnd! - e.selectionStart!),
  ).toBe(6);
  await page.locator(".modes [title=Graph]").click();
  await right(".dots text");
  await action("Open");
  await expect(page.locator(".sheet")).toBeVisible();
  await page.mouse.click(1353, 824, { button: "right" });
  await page.waitForTimeout(200);
  const bounds = await menu.boundingBox();
  expect(bounds!.x + bounds!.width).toBeLessThan(1361);
  expect(bounds!.y + bounds!.height).toBeLessThan(831);
  await page.mouse.click(300, 20);
  await expect(menu).toHaveCount(0);
  expect(errors).toEqual([]);
});
test("UI drawing, partial eraser, node editing, save, preview and undo", async ({
  page,
}) => {
  test.setTimeout(50000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.getByText("Open project").click();
  await expect(page.locator(".paintBar")).toHaveCount(0);
  await page.locator(".tree .head").click({ button: "right" });
  await page.locator(".ctx").getByText("New screen").click();
  await page.locator("form input").fill("Canvas");
  await page.locator("form .primary").click();
  const tool = (s: string) => page.locator('[data-tool="' + s + '"]').click();
  const shapes = page.locator(".placement.Drawing");
  await tool("Brush");
  await page.waitForTimeout(280);
  const coord = async (x: number, y: number) => {
    const box = (await page.locator(".plane").boundingBox())!;
    return {
      x: box.x + (x * box.width) / 720,
      y: box.y + (y * box.height) / 480,
    };
  };
  const move = async (x: number, y: number, steps = 1) => {
    const p = await coord(x, y);
    await page.mouse.move(p.x, p.y, { steps });
  };
  const drag = async (x: number, y: number, u: number, v: number) => {
    await move(x, y);
    await page.mouse.down();
    await move(u, v, 10);
    await page.mouse.up();
  };
  const click = async (x: number, y: number) => {
    const p = await coord(x, y);
    await page.mouse.click(p.x, p.y);
  };
  await drag(100, 90, 400, 90);
  await expect(shapes).toHaveCount(1);
  await tool("Eraser");
  await drag(250, 50, 250, 120);
  await expect(shapes.locator("mask")).toHaveCount(1);
  await page.keyboard.press("Control+z");
  await expect(shapes.locator("mask")).toHaveCount(0);
  await page.keyboard.press("Control+y");
  await expect(shapes.locator("mask")).toHaveCount(1);
  await tool("Rectangle");
  await page.locator(".paintBar").getByTitle("Fill").click();
  await drag(100, 160, 280, 260);
  await expect(shapes.locator(".ink rect")).toHaveCount(1);
  await tool("Ellipse");
  await page.keyboard.down("Shift");
  await drag(340, 160, 440, 210);
  await page.keyboard.up("Shift");
  const ellipse = shapes.locator("ellipse");
  expect(await ellipse.getAttribute("rx")).toEqual(
    await ellipse.getAttribute("ry"),
  );
  await tool("Arrow");
  await drag(180, 360, 380, 360);
  await tool("Line");
  await drag(180, 400, 380, 400);
  await tool("Vector");
  await click(480, 340);
  await click(540, 180);
  await click(640, 340);
  await page.getByText("Close path", { exact: true }).click();
  await page.keyboard.press("v");
  await expect(shapes).toHaveCount(6);
  await expect(shapes.locator(".node")).toHaveCount(3);
  const path = shapes.locator('[data-shape="Vector"] .ink path');
  const old = await path.getAttribute("d");
  expect(old).toMatch(/Z$/);
  const handle = (await shapes.locator(".node").nth(1).boundingBox())!;
  await page.mouse.move(
    handle.x + handle.width / 2,
    handle.y + handle.height / 2,
  );
  await page.mouse.down();
  await move(580, 120, 6);
  await page.mouse.up();
  await expect(path).not.toHaveAttribute("d", old!);
  await page.screenshot({ path: "test-results/art.png" });
  await page.keyboard.press("Control+d");
  await expect(shapes).toHaveCount(7);
  await page.keyboard.press("Control+z");
  await expect(shapes).toHaveCount(6);
  await page.keyboard.press("p");
  await click(80, 100);
  await click(140, 180);
  await page.keyboard.press("Escape");
  await expect(page.locator(".draft")).toHaveCount(0);
  await expect(shapes).toHaveCount(6);
  await page.keyboard.press("b");
  await page.keyboard.press("Delete");
  await expect(page.locator(".dialog")).toHaveCount(0);
  await page.keyboard.press("v");
  await page.getByText("Preview", { exact: true }).click();
  await expect(page.locator(".paintBar")).toHaveCount(0);
  await expect(shapes.locator(".node")).toHaveCount(0);
  await expect(shapes).toHaveCount(6);
  await page.keyboard.press("Control+s");
  await page.locator("footer button").click();
  await page.getByText("Open project").click();
  await page.locator(".treeRow").filter({ hasText: "Canvas" }).click();
  await expect(shapes).toHaveCount(6);
  await expect(shapes.locator("mask")).toHaveCount(1);
  await page.locator(".paintBar select").selectOption({ index: 1 });
  await page.getByText("Restore erased areas").click();
  await expect(shapes.locator("mask")).toHaveCount(0);
  await page.setViewportSize({ width: 1000, height: 660 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: "test-results/art-small.png" });
  expect(errors).toEqual([]);
});
