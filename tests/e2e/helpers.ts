// SPDX-License-Identifier: AGPL-3.0-or-later
import { expect, type Page } from "@playwright/test";

export interface Birth { y: string; m: string; d: string; time?: string; accuracy?: string; place?: string; pick?: string }
export async function fillBirth(page: Page, b: Birth) {
  await page.getByLabel("年(西暦)").fill(b.y);
  await page.getByLabel("月", { exact: true }).selectOption(b.m);
  await page.getByLabel("日", { exact: true }).selectOption(b.d);
  if (b.accuracy) await page.getByLabel(b.accuracy, { exact: true }).check();
  // 時刻不明でも出生地を聞くので、指定がなければ「わからない」にする
  if (b.accuracy === "不明" && !b.place) await page.getByLabel("わからない", { exact: true }).check();
  if (b.time) await page.getByLabel("時刻", { exact: true }).fill(b.time);
  if (b.place) {
    await page.getByLabel(/市区町村名|都市名/).fill(b.place);
    await page.getByRole("button", { name: new RegExp(`^${b.pick ?? b.place}`) }).first().click();
  }
}
export async function toConfirm(page: Page, b: Birth) {
  await page.goto("./");
  await fillBirth(page, b);
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "計算の条件を確認する" })).toBeVisible();
}
export async function toResults(page: Page, b: Birth) {
  await toConfirm(page, b);
  await page.getByRole("button", { name: "この条件で計算する" }).click();
  await openOverview(page);
}
/** 計算の直後は「ひと目で見る」が開くので、そこから概要へ進む */
export async function openOverview(page: Page) {
  await expect(page.getByRole("heading", { level: 1, name: /こんな人$/ })).toBeVisible();
  await page.getByRole("link", { name: /概要とコピー/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "計算結果の概要" })).toBeVisible();
}
export const SYNTHETIC: Birth = { y: "2000", m: "1", d: "1", time: "12:00", place: "東京都千代田区" };

/** 遺伝子易経のラインの画面を確かめるための、合成の解説データ */
export function lineRecords(): object[] {
  const rec = (key: string, title: string | undefined, body: string, extra = {}) => ({ key, locale: "ja", title, body, sources: [], rights: { status: "owner_provided" }, review: "approved", ...extra });
  const spheres = ["lifes_work", "evolution", "radiance", "purpose", "purpose_venus", "attraction", "iq", "eq", "sq", "core", "vocation", "culture", "brand", "pearl"];
  return [
    rec("gk.profile.guide", "ラインの説明", "説明の本文。", { sections: [{ heading: "6つのライン", body: "節1。" }, { heading: "12種類", body: "節2。" }] }),
    ...[1, 3, 5].map((n) => rec(`gk.profile.line.${n}`, `名前${n}`, `成長${n}`, { summary: `性質${n}` })),
    rec("gk.profile.pair.1_3", "名前1／名前3", "テーマ13"), rec("gk.profile.pair.3_5", "名前3／名前5", "テーマ35"),
    rec("gk.spherelines.guide", "スフィアごとのライン", "一覧の説明。", { sources: [{ title: "本A", url: "https://example.com/book" }] }),
    rec("gk.spherelines.path.venus", undefined, "道の説明。"),
    rec("gk.spherelines.sphere.brand", "ブランド(長い名前)", "ブランドの説明。"),
    ...spheres.flatMap((s) => [1, 2, 3, 4, 5, 6].map((n) => rec(`gk.sphere.${s}.line.${n}`, `${s} 第${n}ライン: ${s}の${n}`, `${s}の${n}の本文。`))),
  ];
}
