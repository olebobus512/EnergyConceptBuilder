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
  await page.locator(".settings select").selectOption("עברית");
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
  await page.locator(".settings select").selectOption("Русский");
  await page.getByText("Оформление").click();
  await page.screenshot({ path: "test-results/settings.png" });
  await page.keyboard.press("Escape");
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
