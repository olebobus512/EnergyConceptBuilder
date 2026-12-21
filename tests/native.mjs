// Run with a disposable demo opened by the WebView2 test process.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.connectOverCDP("http://127.0.0.1:9457");
try {
  const page = browser.contexts()[0].pages()[0];
  page.setDefaultTimeout(7000);
  page.on("pageerror", (e) => console.error(e.message));
  console.log(
    await page.title(),
    (await page.locator("body").innerText()).slice(0, 350),
  );
  await page.screenshot({ path: "test-results/native.png" });
  await page.locator(".placement").first().waitFor();
  assert.equal(await page.locator(".placement").count(), 3);
  await page.locator(".menuBar > button.ghost").last().click();
  const dialog = page.locator(".settings");
  await dialog.waitFor();
  await dialog.getByText("Русский", { exact: true }).click();
  await page.waitForTimeout(300);
  await dialog.screenshot({ path: "test-results/native-settings.png" });
  await dialog.locator("footer .primary").click();
  await page
    .locator(".placement")
    .filter({ hasText: "Shop" })
    .first()
    .click({ button: "right" });
  await page.locator(".ctx").waitFor();
  await page.waitForTimeout(200);
  await page.screenshot({ path: "test-results/native-menu.png" });
  await page.keyboard.press("Escape");
  await page.locator(".treeRow").filter({ hasText: "Balance" }).click();
  await page
    .locator(".sheet button")
    .filter({ hasText: /Simulate|Симуляция/ })
    .click();
  await page.getByText("50 → 40", { exact: false }).first().waitFor();
  await page.locator(".modes [title=Rattle]").click();
  await page.locator("textarea.code").waitFor();
  await page.locator(".treeRow").filter({ hasText: "Shop screen" }).click();
  await page.locator(".placement img").first().waitFor();
  await page
    .locator(".treeRow")
    .filter({ hasText: "Shop", hasNotText: "screen" })
    .first()
    .click();
  await page.locator(".sheet .link").first().waitFor();
  await page.locator(".modes [title=Graph], .modes [title=Граф]").click();
  await page.locator(".dots text").first().waitFor();
  await page
    .locator("button")
    .filter({ hasText: /Validate|Проверить/ })
    .first()
    .click();
  await page.locator(".dock .Information").first().waitFor();
  if (process.env.ECB_DISPOSABLE === "yes") {
    await page.locator(".treeRow").filter({ hasText: "Shop screen" }).click();
    const canvas = page.locator(".plane");
    const tool = async (name) => {
      await page.locator('[data-tool="' + name + '"]').click();
      await page.waitForTimeout(120);
    };
    const move = async (x, y, steps = 1) => {
      const box = await canvas.boundingBox();
      await page.mouse.move(
        box.x + (x * box.width) / 720,
        box.y + (y * box.height) / 480,
        { steps },
      );
    };
    const stroke = async (...pts) => {
      await move(...pts[0]);
      await page.mouse.down();
      for (const [x, y] of pts.slice(1)) await move(x, y, 4);
      await page.mouse.up();
    };
    const color = async (hex) =>
      page.locator(".paintBar input[type=color]").fill(hex);
    await tool("Brush");
    await stroke([164, 153], [202, 148], [243, 148], [283, 151]);
    await tool("Eraser");
    await stroke([213, 140], [213, 159]);
    await tool("Rectangle");
    await color("#8cccf2");
    await stroke([140, 160], [300, 320]);
    await tool("Arrow");
    await stroke([440, 120], [440, 180]);
    await tool("Ellipse");
    await page.locator('.paintBar button[title="Заливка"]').click();
    await color("#6cdbb0");
    await stroke([520, 100], [540, 120]);
    await tool("Vector");
    await color("#f2cd65");
    for (const [x, y] of [
      [180, 380],
      [200, 340],
      [220, 360],
      [240, 340],
      [260, 380],
    ]) {
      await move(x, y);
      await page.mouse.down();
      await page.mouse.up();
    }
    await page
      .locator(".paintBar")
      .getByText("Замкнуть", { exact: true })
      .click();
    await tool("Select");
    await page.locator(".placement.Drawing .node").first().waitFor();
    assert.equal(await page.locator(".placement.Drawing").count(), 5);
    await page.mouse.move(30, 50);
    await page.waitForTimeout(300);
    await page.screenshot({ path: "test-results/native-drawing.png" });
    await page.locator(".treeRow").filter({ hasText: "Brass key" }).click();
    await page.locator("#General input.grow").fill("Copper key");
    await page.keyboard.press("Control+s");
    await page
      .locator("footer")
      .getByText(/Saved|Сохранено/)
      .waitFor();
    await page.locator("footer button").click();
    await page.locator(".projectRow").first().click();
    await page.locator(".treeRow").filter({ hasText: "Copper key" }).waitFor();
    await page
      .locator(".treeRow")
      .filter({ hasText: "Shop", hasNotText: "screen" })
      .first()
      .click();
    await page.locator(".prose").getByText("Copper key").first().waitFor();
    await page.locator(".treeRow").filter({ hasText: "Shop screen" }).click();
    await page
      .locator(".placement.Drawing mask")
      .waitFor({ state: "attached" });
    assert.equal(await page.locator(".placement.Drawing").count(), 5);
    assert.equal(await page.locator(".placement.Button").count(), 1);
    console.log(
      "Native save, reopen, UI drawings, eraser and renamed link passed",
    );
  }
  console.log("Native demo passed");
} finally {
  await browser.close();
}
