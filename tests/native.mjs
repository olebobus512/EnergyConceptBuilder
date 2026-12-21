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
    console.log("Native save, reopen and renamed link passed");
  }
  console.log("Native demo passed");
} finally {
  await browser.close();
}
