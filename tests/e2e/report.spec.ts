// SPDX-License-Identifier: AGPL-3.0-or-later
import { expect, test } from "@playwright/test";
import { fillBirth, openOverview, SYNTHETIC } from "./helpers";

test("PDFレポート: 保存した名前が題名と表紙に入り、戻る・進む・読み込み直しでも同じレポートを開ける", async ({ page }) => {
  await page.goto("./");
  await fillBirth(page, SYNTHETIC);
  await page.getByLabel("入力情報をこの端末に保存する").check();
  await page.getByLabel("保存する名前").fill("テスト花子");
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await page.getByRole("button", { name: "この条件で計算する" }).click();
  await openOverview(page);
  await page.getByRole("link", { name: "西洋占星術のレポート" }).click();
  await expect(page.locator(".report-cover h1")).toHaveText("西洋占星術");
  await expect(page).toHaveTitle("出生プロフィール_西洋占星術_テスト花子");
  await expect(page.locator(".report-person")).toHaveText("テスト花子");
  await expect(page.locator(".report-cover")).toContainText("12:00");

  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "計算結果の概要" })).toBeVisible();
  await expect(page).toHaveTitle("出生プロフィール");
  await page.goForward();
  await expect(page.locator(".report-cover h1")).toHaveText("西洋占星術");

  await page.reload();
  await expect(page.locator(".report-cover h1")).toHaveText("西洋占星術");
  await expect(page).toHaveTitle("出生プロフィール_西洋占星術_テスト花子");
  await expect(page.locator(".report-cover")).toContainText("12:00");

  // 体系を切り替えると、題名も切り替わる
  await page.goto("./#report/vedic");
  await expect(page.locator(".report-cover h1")).toHaveText("インド占星術");
  await expect(page).toHaveTitle("出生プロフィール_インド占星術_テスト花子");
});

test("PDFレポート: 時刻不明・出生地わからないでも5つの体系のレポートを開け、0時0分で計算したことを表紙に書く", async ({ page }) => {
  await page.goto("./");
  await fillBirth(page, { y: "2000", m: "1", d: "1", accuracy: "不明" });
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await page.getByRole("button", { name: "この条件で計算する" }).click();
  await openOverview(page);
  await expect(page.locator(".report-links a")).toHaveCount(5);
  for (const id of ["western", "vedic", "esoteric", "gene_keys"]) {
    await page.goto(`./#report/${id}`);
    await expect(page.locator(".report-cover")).toContainText("不明(0時0分として計算)");
    await expect(page.locator(".report-cover .notice").first()).toHaveText("出生時刻が不明のため、0時0分として計算しています。");
  }
  // 数秘術は時刻を使わないので、仮計算の注意を出さない
  await page.goto("./#report/numerology");
  await expect(page.locator(".report-cover h1")).toHaveText("数秘術");
  await expect(page.locator(".report-cover .notice")).toHaveCount(0);
});
