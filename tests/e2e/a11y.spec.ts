// SPDX-License-Identifier: AGPL-3.0-or-later
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { lineRecords, SYNTHETIC, toConfirm, toResults } from "./helpers";

const check = async (page: import("@playwright/test").Page) => {
  const { violations } = await new AxeBuilder({ page: page as never }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
};
test("入力画面", async ({ page }) => { await page.goto("./"); await check(page); });
test("確認画面", async ({ page }) => { await toConfirm(page, SYNTHETIC); await check(page); });
test("概要と各体系", async ({ page }) => {
  await toResults(page, SYNTHETIC);
  await check(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("link", { name: "ひと目で見る" }).click();
  await expect(page.locator(".g-canvas")).toBeVisible();
  await check(page);
  await page.getByRole("link", { name: /概要とコピー/ }).click();
  for (const tab of ["遺伝子易経", "西洋占星術", "秘教占星術", "インド占星術", "数秘術"]) {
    await page.getByRole("link", { name: tab, exact: true }).first().click();
    await check(page);
  }
  await page.getByRole("link", { name: "ライフパス" }).first().click();
  await check(page);
});
test("他の人のプロフィールを見る画面", async ({ page }) => {
  await toResults(page, SYNTHETIC);
  await page.getByRole("link", { name: "他の人のプロフィールも見る" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "他の人のプロフィールを見る" })).toBeVisible();
  await check(page);
});
test("PDFレポート", async ({ page }) => {
  await toResults(page, SYNTHETIC);
  for (const id of ["western", "vedic", "esoteric", "gene_keys", "numerology"]) {
    await page.goto(`./#report/${id}`);
    await expect(page.locator(".report-cover h1")).toBeVisible();
    await check(page);
  }
});
test("このサイトについて", async ({ page }) => { await page.goto("./#about"); await check(page); });
test("ホーム画面に追加", async ({ page }) => { await page.goto("./#install"); await check(page); });
test("遺伝子易経のラインの解説を開いた状態", async ({ page }) => {
  await page.route("**/content/ja.json", (r) => r.fulfill({ json: { schemaVersion: 1, records: lineRecords() } }));
  await toResults(page, SYNTHETIC);
  await page.goto("./#gene_keys");
  for (const s of await page.locator("details.card > summary").all()) await s.click();
  for (const s of await page.locator(".lines-guide > summary").all()) await s.click();
  await check(page);
});
test("保存した人がいる入力画面", async ({ page }) => {
  await page.goto("./");
  await page.evaluate(() => {
    const draft = { date: "2000-01-01", timeAccuracy: "unknown" };
    localStorage.setItem("birth-profile-people", JSON.stringify(["あおい", "あかね", "みどり", "むらさき"].map((name, i) => ({ id: `p${i}`, name, draft, placeLabel: "" }))));
  });
  await page.reload();
  await page.getByRole("button", { name: "あおいの保存を消す" }).click();
  await page.getByLabel("入力情報をこの端末に保存する").check();
  await check(page);
});
