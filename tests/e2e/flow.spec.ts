// SPDX-License-Identifier: AGPL-3.0-or-later
import { expect, test } from "@playwright/test";
import { fillBirth, lineRecords, SYNTHETIC, toConfirm, toResults, openOverview } from "./helpers";

test("入力から結果まで、Python 基準と同じ値が表示される", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  await toConfirm(page, SYNTHETIC);
  await expect(page.getByText("UTC+09:00")).toBeVisible();
  await expect(page.getByText("2000-01-01 03:00:00 UTC")).toBeVisible();
  await page.getByRole("button", { name: "この条件で計算する" }).click();
  await openOverview(page);
  await page.getByRole("link", { name: "遺伝子易経", exact: true }).first().click();
  const want: Record<string, string> = { ライフワーク: "38.1", 進化: "39.1", 輝き: "48.3", 目的: "21.3", 引き寄せ: "29.3", "知能指数（IQ）": "34.2", "心の知能指数（EQ）": "30.4", "魂の知能指数（SQ）": "29.5", コア: "26.6", 天職: "26.6", 文化: "27.1", パール: "42.5" };
  // ヴィーナスの道とパールの道は最初は閉じているので、開いてから確かめる
  for (const x of await page.locator("details.card > summary", { hasText: /の道\(\d件\)/ }).all()) await x.click();
  for (const [label, value] of Object.entries(want)) {
    await expect(page.locator(".items").getByRole("link", { name: `${label} ${value}` })).toBeVisible();
  }
  await expect(page.getByRole("link", { name: "公式サイト(日本語)" })).toHaveAttribute("href", "https://genekeys-japan.jp/");
  await page.getByRole("link", { name: "インド占星術", exact: true }).click();
  await expect(page.getByText("スヴァーティー 第3パーダ")).toBeVisible();
  await page.getByRole("link", { name: "西洋占星術", exact: true }).click();
  await expect(page.getByRole("link", { name: /ASC 牡羊座 23\.\d\d°/ })).toBeVisible();
  await page.getByRole("link", { name: "数秘術", exact: true }).click();
  await expect(page.getByRole("link", { name: "ライフパス 4" })).toBeVisible();
  await expect(page.getByText("2 + 0 + 0 + 0 + 0 + 1 + 0 + 1 = 4")).toBeVisible();
  expect(errors).toEqual([]);
});

test("詳細は解説準備中でも動き、辞典と公式への案内がある", async ({ page }) => {
  await toResults(page, SYNTHETIC);
  await page.getByRole("link", { name: "ライフワーク 38.1" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "ライフワーク" })).toBeVisible();
  if (!process.env.E2E_BASE) await expect(page.getByText("解説準備中").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: /^第38の鍵/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "第38の鍵を64卦辞典で読む" })).toHaveAttribute("href", /iching\/#ich-hex-38$/);
  await expect(page.getByRole("link", { name: "公式サイト(日本語)" })).toBeVisible();
  await expect(page.getByRole("link", { name: "個別コーチングについて見る" })).toHaveAttribute("href", /session\/coaching-session\/$/);
  await expect(page.getByRole("link", { name: "お問い合わせ" })).toHaveAttribute("href", /inquiry\/$/);
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "計算結果の概要" })).toBeVisible();
});

test("時刻不明は0時0分として、すべての体系を計算する", async ({ page }) => {
  // 比べるもとになる、0時0分と入れた場合
  await toResults(page, { ...SYNTHETIC, time: "00:00" });
  const values = async () => (await page.locator(".items .item strong").allTextContents()).join("|");
  const midnight = await values();
  await page.getByRole("button", { name: "入力をやり直す" }).click();
  await page.getByLabel("不明", { exact: true }).check();
  await expect(page.getByText("時刻が不明の場合は、0時0分として計算します。")).toBeVisible();
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await expect(page.getByText("不明(0時0分として計算)")).toBeVisible();
  await expect(page.getByText("1999-12-31 15:00:00 UTC")).toBeVisible();
  await page.getByRole("button", { name: "この条件で計算する" }).click();
  await expect(page.getByText("出生時刻が不明のため、0時0分として計算しています。")).toBeVisible();
  await openOverview(page);
  expect(await values()).toBe(midnight);
  await expect(page.getByText("この体系の計算には出生時刻が必要です。")).toHaveCount(0);
  await page.getByRole("link", { name: /^太陽/ }).first().click();
  await expect(page.getByText("出生時刻が不明のため、0時0分として計算しています。")).toBeVisible();
});

test("時刻も出生地も不明なら、0時0分で計算し、ASCとラグナは保留する", async ({ page }) => {
  await toConfirm(page, { y: "2000", m: "1", d: "1", accuracy: "不明" });
  await page.getByRole("button", { name: "この条件で計算する" }).click();
  await expect(page.locator(".g-canvas")).toBeVisible();
  await expect(page.locator(".g-ball")).toHaveCount(10);
  await expect(page.locator(".g-places")).toHaveCount(0);
  await expect(page.getByText("生まれた場所を入れると、顔と星がつきます。")).toBeVisible();
  await openOverview(page);
  await expect(page.getByRole("link", { name: "ライフパス 4" })).toBeVisible();
  await page.getByRole("link", { name: "西洋占星術", exact: true }).first().click();
  await expect(page.getByText("ハウス、ASC、MCは保留しています")).toBeVisible();
});

test("おおよその時刻は仮計算の1行を出す", async ({ page }) => {
  await toResults(page, { ...SYNTHETIC, accuracy: "おおよそわかる" });
  await expect(page.getByText("おおよその時刻による仮計算です。")).toBeVisible();
});

test("日本の夏時間: 存在しない時刻と重複する時刻", async ({ page }) => {
  await toConfirm(page, { y: "1950", m: "5", d: "7", time: "00:30", place: "東京都千代田区" });
  await expect(page.getByText("この現地時刻は存在しません")).toBeVisible();
  await expect(page.getByRole("button", { name: "この条件で計算する" })).toBeDisabled();

  await toConfirm(page, { y: "1950", m: "9", d: "10", time: "00:30", place: "東京都千代田区" });
  await expect(page.getByRole("button", { name: "この条件で計算する" })).toBeDisabled();
  await page.getByRole("button", { name: /切り替え後/ }).click();
  await expect(page.getByText("1950-09-09 15:30:00 UTC")).toBeVisible();
  await page.getByRole("button", { name: "この条件で計算する" }).click();
  await openOverview(page);
});

test("夏時間中の日本は UTC+10 と表示する", async ({ page }) => {
  await toConfirm(page, { y: "1950", m: "7", d: "1", time: "10:00", place: "東京都千代田区" });
  await expect(page.getByText("UTC+10:00(夏時間)")).toBeVisible();
});

test("海外の検索と1970年以前の UTC差修正", async ({ page }) => {
  await page.goto("./");
  await fillBirth(page, { y: "1935", m: "7", d: "1", time: "12:00" });
  await page.getByLabel("海外", { exact: true }).check();
  await page.getByLabel(/都市名/).fill("アムステルダム");
  await page.getByRole("button", { name: /アムステルダム/ }).first().click();
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await expect(page.getByText("1970年より前の海外の時刻記録")).toBeVisible();
  await page.getByLabel("UTC差(例: +09:00)").fill("+01:19:32");
  await page.getByRole("button", { name: "この値を使う" }).click();
  await expect(page.getByText("1935-07-01 10:40:28 UTC")).toBeVisible();
  await page.getByRole("button", { name: "この条件で計算する" }).click();
  await expect(page.getByText("UTC差は入力された値を使っています。")).toBeVisible();
});

test("出生地不明はハウスとラグナを保留する", async ({ page }) => {
  await page.goto("./");
  await fillBirth(page, { y: "2000", m: "1", d: "1", time: "12:00" });
  await page.getByLabel("わからない", { exact: true }).check();
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await page.getByRole("button", { name: "この条件で計算する" }).click();
  await openOverview(page);
  await page.getByRole("link", { name: "西洋占星術", exact: true }).first().click();
  await expect(page.getByText("ハウス、ASC、MCは保留しています")).toBeVisible();
});

test("緯度・経度の手入力", async ({ page }) => {
  await page.goto("./");
  await fillBirth(page, { y: "2000", m: "1", d: "1", time: "12:00" });
  await page.getByLabel("緯度・経度で入力", { exact: true }).check();
  await page.getByLabel("緯度(北が正)").fill("95");
  await page.getByLabel("経度(東が正)").fill("139");
  await page.getByRole("button", { name: "この地点を使う" }).click();
  await expect(page.getByText("緯度は -90〜90")).toBeVisible();
  await page.getByLabel("緯度(北が正)").fill("35.68");
  await page.getByRole("button", { name: "この地点を使う" }).click();
  await expect(page.getByText("この地点を使います。")).toBeVisible();
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await expect(page.getByText("35.68, 139")).toBeVisible();
});

test("旧地名の検索と案内", async ({ page }) => {
  await page.goto("./");
  await page.getByLabel(/市区町村名/).fill("牛窓町牛窓");
  await expect(page.getByText("候補が見つかりません。")).toBeVisible();
  await expect(page.getByText("合併後の現在の市町村")).toBeVisible();
  await page.getByLabel(/旧地名・地区名から探す/).check();
  await expect(page.getByRole("button", { name: /牛窓町牛窓/ })).toBeVisible();
});

test("入力エラー: 未来の日付、未入力", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await expect(page.getByRole("alert")).toContainText("生年月日");
  await fillBirth(page, { y: "2999", m: "1", d: "1", accuracy: "不明" });
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await expect(page.getByRole("alert")).toContainText("未来");
  await fillBirth(page, { y: "2001", m: "2", d: "30" });
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await expect(page.getByRole("alert")).toContainText("実在");
});

test("名前を付けたときだけ保存し、保存した人から結果を開ける。消すと残らない", async ({ page }) => {
  await toResults(page, SYNTHETIC);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);

  await page.getByRole("button", { name: "入力をやり直す" }).click();
  await expect(page.getByRole("heading", { name: "保存した人" })).toHaveCount(0);
  const box = page.getByLabel("入力情報をこの端末に保存する");
  await expect(box).not.toBeChecked();
  await box.check();
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await expect(page.getByRole("alert")).toHaveText("保存する名前を入力してください。");
  await page.getByLabel("保存する名前").fill("テスト太郎");
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "計算の条件を確認する" })).toBeVisible();
  // 保存は、計算できたあとに行う
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  await page.getByRole("button", { name: "この条件で計算する" }).click();
  await openOverview(page);
  await expect(page.getByText("表示中: テスト太郎")).toBeVisible();
  expect(await page.evaluate(() => localStorage.length)).toBe(1);

  // 2人目を新しく入力して保存する
  await page.getByRole("button", { name: "入力をやり直す" }).click();
  await expect(page.locator(".people-list li")).toHaveCount(1);
  await page.getByRole("button", { name: /別の人を新しく入力する/ }).click();
  await expect(page.getByLabel("年(西暦)")).toHaveValue("");
  await expect(box).not.toBeChecked();
  await fillBirth(page, { y: "2001", m: "2", d: "3", accuracy: "不明" });
  await box.check();
  await page.getByLabel("保存する名前").fill("テスト花子");
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await page.getByRole("button", { name: "この条件で計算する" }).click();
  await openOverview(page);
  await expect(page.getByText("表示中: テスト花子")).toBeVisible();

  // 保存した人を選ぶと、確認の画面を通らずに結果を開く
  await page.getByRole("button", { name: "入力をやり直す" }).click();
  await expect(page.locator(".people-list li")).toHaveCount(2);
  await page.locator(".people-list .person", { hasText: "テスト太郎" }).click();
  await openOverview(page);
  await expect(page.getByText("表示中: テスト太郎")).toBeVisible();
  await expect(page.getByRole("link", { name: /^ライフパス 4/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /^ライフワーク 38\.1/ })).toBeVisible();

  // 読み込み直しても、保存した人の一覧は残る。消すと残らない
  await page.getByRole("button", { name: "入力をやり直す" }).click();
  await page.reload();
  await expect(page.locator(".people-list li")).toHaveCount(2);
  await page.getByRole("button", { name: "テスト花子の保存を消す" }).click();
  await page.getByRole("group", { name: "テスト花子の保存を消す確認" }).getByRole("button", { name: "やめる" }).click();
  await expect(page.locator(".people-list li")).toHaveCount(2);
  await page.getByRole("button", { name: "テスト花子の保存を消す" }).click();
  await page.getByRole("group", { name: "テスト花子の保存を消す確認" }).getByRole("button", { name: "消す" }).click();
  await expect(page.locator(".people-list li")).toHaveCount(1);
  await page.getByRole("button", { name: "テスト太郎の保存を消す" }).click();
  await page.getByRole("group", { name: "テスト太郎の保存を消す確認" }).getByRole("button", { name: "消す" }).click();
  await expect(page.getByRole("heading", { name: "保存した人" })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test("同じ名前で保存すると上書きし、人数が増えると名前で探せる。以前の版の保存も引き継ぐ", async ({ page }) => {
  await page.goto("./");
  await page.evaluate(() => {
    const draft = { date: "2000-01-01", timeAccuracy: "unknown" };
    localStorage.setItem("birth-profile-people", JSON.stringify(["あおい", "あかね", "みどり", "むらさき"].map((name, i) => ({ id: `p${i}`, name, draft, placeLabel: "" }))));
  });
  await page.reload();
  await expect(page.locator(".people-list li")).toHaveCount(4);
  await expect(page.locator(".people")).toContainText("この端末には200人まで保存できます(いま4人)。");
  await page.getByLabel("名前で探す").fill("あ");
  await expect(page.locator(".people-list .person")).toHaveText([/^あおい/, /^あかね/]);
  await page.getByLabel("名前で探す").fill("いない");
  await expect(page.getByText("その名前の人は保存されていません。")).toBeVisible();
  await page.getByLabel("名前で探す").fill("");

  // 同じ名前で保存すると、人数は増えずに内容が入れ替わる
  await fillBirth(page, { y: "1999", m: "12", d: "31", accuracy: "不明" });
  await page.getByLabel("入力情報をこの端末に保存する").check();
  await page.getByLabel("保存する名前").fill("みどり");
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await page.getByRole("button", { name: "この条件で計算する" }).click();
  await openOverview(page);
  await expect(page.getByText("表示中: みどり")).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("birth-profile-people")!) as { name: string; draft: { date: string } }[]);
  expect(saved).toHaveLength(4);
  expect(saved.find((p) => p.name === "みどり")!.draft.date).toBe("1999-12-31");

  // 以前の版で保存した1件は、「保存した入力」として一覧に入る
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("birth-profile-draft", JSON.stringify({ draft: { date: "2000-01-01", timeAccuracy: "unknown" }, placeLabel: "" }));
  });
  await page.reload();
  await expect(page.locator(".people-list .person")).toHaveText([/^保存した入力/]);
  expect(await page.evaluate(() => [localStorage.getItem("birth-profile-draft"), localStorage.length])).toEqual([null, 1]);
  await page.locator(".people-list .person", { hasText: "保存した入力" }).click();
  await openOverview(page);
  await expect(page.getByRole("link", { name: /^ライフパス 4/ })).toBeVisible();
  // 出生地を聞いていなかった頃の時刻不明の入力も、0時0分で計算する
  await expect(page.getByText("この体系の計算には出生時刻が必要です。")).toHaveCount(0);
});

test("読み込み直しても見ていた画面に戻り、入力をやり直すと残らない", async ({ page }) => {
  await toResults(page, SYNTHETIC);
  await page.getByRole("navigation", { name: "体系の切り替え" }).getByRole("link", { name: "遺伝子易経", exact: true }).click();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "遺伝子易経" })).toBeVisible();
  await expect(page.locator(".items").getByRole("link", { name: /^ライフワーク 38\.1/ })).toBeVisible();
  // 項目の解説のページでも同じ
  await page.locator(".items").getByRole("link", { name: /^ライフワーク 38\.1/ }).click();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "ライフワーク" })).toBeVisible();
  // 置いているのはこのタブの中だけで、端末には保存しない
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 1]);

  await page.getByRole("link", { name: "遺伝子易経へ戻る" }).click();
  await page.getByRole("button", { name: "入力をやり直す" }).click();
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "出生情報を入力する" })).toBeVisible();
  await expect(page.getByLabel("年(西暦)")).toHaveValue("");
});

test("このサイトについて: ライセンスと出典に到達できる", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("link", { name: "このサイトについて" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "このサイトについて" })).toBeVisible();
  for (const name of ["ライセンス全文", "第三者の依存物", "地名・時刻データの出典"]) {
    const href = await page.getByRole("link", { name }).getAttribute("href");
    const r = await page.request.get(new URL(href!, page.url()).href);
    expect(r.status(), name).toBe(200);
  }
  await expect(page.getByText("GeoNames(CC BY 4.0)")).toBeVisible();
});

test("すべての結果と体系別の結果をコピーできる", async ({ page }) => {
  // ブラウザごとの権限の差を避けるため、書き込まれた文字列を記録して確かめる
  await page.addInitScript(() => {
    (window as unknown as { copied: string[] }).copied = [];
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t: string) => { (window as unknown as { copied: string[] }).copied.push(t); } } });
  });
  await toResults(page, SYNTHETIC);
  const last = () => page.evaluate(() => (window as unknown as { copied: string[] }).copied.at(-1) ?? "");
  await page.getByRole("button", { name: "すべての分析結果をコピー" }).click();
  await expect(page.getByRole("button", { name: "コピーしました" })).toBeVisible();
  const all = await last();
  for (const x of ["■ 遺伝子易経", "■ 西洋占星術", "■ インド占星術", "■ 数秘術", "38.1", "ライフパス: 4"]) expect(all).toContain(x);
  expect(all).toContain("生年月日: 2000-01-01");
  expect(all).toContain("出生時刻: 12:00");
  expect(all).toContain("出生地: 東京都千代田区");
  await expect(page.getByText("コピーには生年月日、時刻、出生地と解説の本文が含まれます。")).toBeVisible();

  await expect(page.getByText("コピーしてAIでの分析などでご活用ください。")).toBeVisible();
  await expect(page.getByRole("heading", { name: "AI鑑定用プロンプト生成" })).toBeVisible();
  const patterns: [string, string][] = [["総合的な鑑定", "総合的に鑑定"], ["占術ごとの鑑定", "占術ごとに分けて"], ["魂の目的とカルマ的な課題", "カルマ的な課題を読み解いて"], ["人生の変曲点と1年ごとの運勢", "1年ごとの運勢を読み解いて"], ["7年周期の振り返り", "一度に1つだけ質問"]];
  for (const [name, phrase] of patterns) {
    await page.getByRole("button", { name }).click();
    await expect.poll(last).toContain(phrase);
    // 完了の案内が次のボタンに隠れないこと
    const status = page.locator(".prompt-buttons .copy-status").filter({ hasText: "コピーしました" }).first();
    await expect(status).toBeVisible();
    const overlaps = await status.evaluate((el) => {
      const a = el.getBoundingClientRect();
      return Array.from(document.querySelectorAll(".prompt-buttons .copy-btn")).filter((b) => {
        const r = b.getBoundingClientRect();
        return a.left < r.right && r.left < a.right && a.top < r.bottom && r.top < a.bottom;
      }).length;
    });
    expect(overlaps).toBe(0);
    const prompt = await last();
    expect(prompt).toContain("# 鑑定内容");
    expect(prompt).toContain("生年月日: 2000-01-01");
    expect(prompt).toContain("■ 数秘術");
  }

  await page.getByRole("button", { name: "遺伝子易経の観照サポート" }).click();
  await expect.poll(last).toContain("観照に寄り添う案内役");
  expect(await last()).toContain("■ 遺伝子易経");
  expect(await last()).not.toContain("■ 数秘術");

  await page.getByRole("button", { name: "西洋占星術の分析結果をコピー" }).click();
  const card = await last();
  expect(card).toContain("■ 西洋占星術");
  expect(card).not.toContain("■ 遺伝子易経");

  await page.getByRole("navigation", { name: "体系の切り替え" }).getByRole("link", { name: "遺伝子易経", exact: true }).click();
  await expect(page.getByRole("heading", { name: "AI観照サポート用プロンプト生成" })).toBeVisible();
  await expect(page.getByRole("button", { name: /鑑定$/ })).toHaveCount(0);
  await page.getByRole("button", { name: "観照をサポートするプロンプト" }).click();
  await expect.poll(last).toContain("鑑定や診断ではなく");

  await page.getByRole("link", { name: "インド占星術", exact: true }).first().click();
  await page.getByRole("button", { name: "インド占星術の分析結果をコピー" }).click();
  const tab = await last();
  expect(tab).toContain("■ インド占星術");
  expect(tab).toContain("スヴァーティー");
  expect(tab).not.toContain("■ 数秘術");
  await page.getByRole("button", { name: "インド占星術の鑑定" }).click();
  await expect(page.getByText("プロンプトと鑑定内容をコピーしました。")).toBeVisible();
  const tabPrompt = await last();
  expect(tabPrompt).toContain("あなたはインド占星術に詳しい鑑定士です");
  expect(tabPrompt).not.toContain("占術ごとに分けて");
  expect(tabPrompt).not.toContain("遺伝子易経");
  expect(tabPrompt).toContain("■ インド占星術");
  expect(tabPrompt).not.toContain("■ 数秘術");
});

test("結果の画面にセッションの案内があり、コピーの文章には入らない", async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { copied: string[] }).copied = [];
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t: string) => { (window as unknown as { copied: string[] }).copied.push(t); } } });
  });
  await toResults(page, SYNTHETIC);
  for (const tab of ["概要", "遺伝子易経", "西洋占星術", "秘教占星術", "インド占星術", "数秘術"]) {
    await page.getByRole("navigation", { name: "体系の切り替え" }).getByRole("link", { name: tab, exact: true }).click();
    await expect(page.getByRole("heading", { name: "知ったことを、現実の変化につなげるために" })).toBeVisible();
    await expect(page.getByRole("link", { name: "個別コーチングについて見る" })).toHaveAttribute("href", /session\/coaching-session\/$/);
    await expect(page.locator(".session-invite").getByRole("link", { name: "お問い合わせ" })).toHaveAttribute("href", /inquiry\/$/);
  }
  await page.getByRole("navigation", { name: "体系の切り替え" }).getByRole("link", { name: "概要", exact: true }).click();
  await page.getByRole("button", { name: "すべての分析結果をコピー" }).click();
  await page.getByRole("button", { name: "総合的な鑑定" }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { copied: string[] }).copied.length)).toBe(2);
  const all = await page.evaluate(() => (window as unknown as { copied: string[] }).copied.join("\n"));
  expect(all).not.toContain("コーチング");
  expect(all).not.toContain("お問い合わせ");
});

test("解説辞典へ11の番号を渡す", async ({ page }) => {
  await toResults(page, SYNTHETIC);
  const want = "38.1 39.1 48.3 21.3 29.3 34.2 30.4 29.5 26.6 27.1 42.5";
  for (const scope of ["overview", "gene_keys"]) {
    if (scope === "gene_keys") await page.getByRole("navigation", { name: "体系の切り替え" }).getByRole("link", { name: "遺伝子易経", exact: true }).click();
    const link = page.getByRole("link", { name: /解説辞典で詳しく見る/ });
    await expect(link).toHaveCount(1);
    const url = new URL((await link.getAttribute("href"))!);
    expect(url.origin + url.pathname).toBe("https://morikawatakashi.com/iching/");
    // 番号はサーバーや GA4 に渡らない # で渡す
    expect(url.search).toBe("");
    expect(decodeURIComponent(url.hash)).toBe(`#q=${want}`);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noreferrer/);
  }
});

test("このサイトについて: 運営者の文章を HTML として解釈せず表示する", async ({ page }) => {
  // 手元の配信物には解説データがないので、応答を差し替えて確かめる
  await page.route("**/content/ja.json", (r) => r.fulfill({ json: { schemaVersion: 1, records: [{ key: "site.about", locale: "ja", body: "## 見出しA\n\n本文の**強調**と<img src=x onerror=alert(1)>\n\n| 列1 | 列2 |\n|---|---|\n| **値1** | 値2 |", sources: [], rights: { status: "owner_original" }, review: "approved" }] } }));
  await page.goto("./#about");
  await expect(page.getByRole("heading", { level: 2, name: "見出しA" })).toBeVisible();
  await expect(page.locator(".about-article strong").first()).toHaveText("強調");
  await expect(page.locator(".about-article img")).toHaveCount(0);
  await expect(page.getByText("<img src=x onerror=alert(1)>", { exact: false })).toBeVisible();
  await expect(page.getByRole("cell", { name: "値1" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "出生情報の扱い" })).toBeVisible();
});

test("スマホ幅でも横にはみ出さない", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("./");
  const over = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(await over()).toBeLessThanOrEqual(0);
  await toResults(page, SYNTHETIC);
  for (const tab of ["遺伝子易経", "西洋占星術", "秘教占星術", "インド占星術", "数秘術"]) {
    await page.getByRole("link", { name: tab, exact: true }).first().click();
    expect(await over(), tab).toBeLessThanOrEqual(0);
  }
  await page.getByRole("link", { name: "ライフパス 4" }).click();
  expect(await over()).toBeLessThanOrEqual(0);
});

test("秘教占星術: チャート、支配星の切り替え、総合的な読み解き、学ぶページ", async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { copied: string[] }).copied = [];
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t: string) => { (window as unknown as { copied: string[] }).copied.push(t); } } });
  });
  await toResults(page, SYNTHETIC);
  await page.getByRole("navigation", { name: "体系の切り替え" }).getByRole("link", { name: "秘教占星術", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "秘教占星術" })).toBeVisible();
  // 読み解きがチャートより先にある
  expect(await page.locator("#eso-synthesis-title, #eso-chart-title").allTextContents()).toEqual(["総合的な読み解き", "チャート"]);
  // くわしさを選ぶと文章が変わり、読み込み直しても残る
  const level = (name: string) => page.getByRole("button", { name, exact: true });
  await expect(level("初めての人")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".synthesis-card")).not.toContainText("支配星");
  await expect(page.getByRole("link", { name: /ヴァルカン 位置算出対象外/ })).toBeHidden();
  await level("少し知っている人").click();
  await expect(page.locator(".synthesis-card")).toContainText("牡羊座の秘教的支配星は水星です。");
  await level("詳しい人").click();
  await expect(page.locator(".synthesis-card")).toContainText("光線の通り道");
  await page.reload();
  await expect(level("詳しい人")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("ハイアラーキの支配星")).toHaveCount(0);
  // 2000-01-01 12:00 東京: ASC 牡羊座、秘教的支配星は水星
  await expect(page.getByRole("link", { name: /ASC\(魂の方向性\) 牡羊座/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /ASCの秘教的支配星 水星\(第4光線\) 山羊座/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /ヴァルカン 位置算出対象外/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /地球 蟹座 9\.99° 第3ハウス\(象徴的位置\)/ })).toBeVisible();
  const chart = page.getByRole("img", { name: /出生チャート/ });
  await expect(chart).toBeVisible();
  await expect(chart.getByRole("button", { name: "水星(ASCの秘教的支配星)" })).toBeVisible();
  await page.getByRole("button", { name: "通常の支配星", exact: true }).click();
  await expect(chart.getByRole("button", { name: "火星(ASCの通常の支配星)" })).toBeVisible();
  await chart.getByRole("button", { name: "地球" }).click();
  await expect(page.locator(".body-panel")).toContainText("射手座");
  const headings = ["二枚のホロスコープを重ねて読む", "背負ってきた荷物の下ろし方", "七光線から見えるテーマ"];
  for (const h of headings) await expect(page.getByRole("heading", { level: 3, name: h })).toBeVisible();
  await expect(page.locator(".synthesis-card")).toContainText("あなた自身の魂の光線を決めるものではありません");
  await page.getByRole("button", { name: "秘教占星術の分析結果をコピー" }).click();
  await page.getByRole("button", { name: "秘教占星術の鑑定" }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { copied: string[] }).copied.length)).toBe(2);
  const [copy, prompt] = await page.evaluate(() => (window as unknown as { copied: string[] }).copied);
  expect(copy).toContain("〈総合的な読み解き〉");
  expect(copy).toContain("ヴァルカン: 位置算出対象外");
  expect(copy).not.toContain("■ 西洋占星術");
  expect(prompt).toContain("あなたは秘教占星術に詳しい鑑定士です");
  await page.getByRole("link", { name: "天秤座", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: /天秤座/ })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "秘教占星術" })).toBeVisible();
});

test("秘教占星術: 出生地がなければASCを出さない", async ({ page }) => {
  await page.goto("./");
  await fillBirth(page, { y: "2000", m: "1", d: "1", time: "12:00" });
  await page.getByRole("radio", { name: "わからない" }).check();
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await page.getByRole("button", { name: "この条件で計算する" }).click();
  await openOverview(page);
  await page.getByRole("navigation", { name: "体系の切り替え" }).getByRole("link", { name: "秘教占星術", exact: true }).click();
  await expect(page.getByText("出生地がないため、ASCとハウスは表示していません。").first()).toBeVisible();
  await expect(page.locator(".items").getByRole("link", { name: /^ASC/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /太陽\(パーソナリティ\) 山羊座/ })).toBeVisible();
});

test("西洋・インド・遺伝子易経にもチャートがあり、選ぶと解説を出す", async ({ page }) => {
  await toResults(page, SYNTHETIC);
  const nav = page.getByRole("navigation", { name: "体系の切り替え" });
  await nav.getByRole("link", { name: "西洋占星術", exact: true }).click();
  const wheel = page.getByRole("img", { name: /西洋占星術の出生チャート/ });
  await expect(wheel).toBeVisible();
  await wheel.getByRole("button", { name: "火星" }).click();
  await expect(page.locator(".body-panel")).toContainText("火星: 水瓶座");
  await expect(page.locator(".body-panel").getByRole("link", { name: "火星のページで詳しく読む" })).toBeVisible();
  await nav.getByRole("link", { name: "インド占星術", exact: true }).click();
  await expect(page.getByRole("heading", { name: "チャート(南インド式)" })).toBeVisible();
  await expect(page.locator(".rasi-cell.is-lagna")).toHaveCount(1);
  await page.getByRole("group", { name: /ラーシ・チャート/ }).getByRole("button", { name: /^月/ }).click();
  await expect(page.locator(".body-panel")).toContainText("月");
  await nav.getByRole("link", { name: "遺伝子易経", exact: true }).click();
  await expect(page.getByRole("img", { name: /遺伝子易経のチャート/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^天職・コア 26\.6$/ })).toBeVisible();
  // 円の横に言葉が並ぶと押せる範囲の真ん中が円から外れるため、円そのものを押す
  await page.getByRole("button", { name: /ライフワーク\s*38\.1/ }).locator(".gk-circle").click();
  await expect(page.locator(".body-panel")).toContainText("ライフワーク: 38.1");
  // 解説データがあれば円の横に言葉が並び、言葉のあたりを押しても選べる
  if (process.env.E2E_BASE) {
    const evo = page.getByRole("button", { name: /^進化/ });
    await evo.scrollIntoViewIfNeeded();
    const c = (await evo.locator(".gk-circle").boundingBox())!;
    await page.mouse.click(c.x + c.width + 30, c.y + c.height / 2);
    await expect(page.locator(".body-panel")).toContainText("進化: 39.1");
  }
});

test("プロンプトの長さ: 詳しくは上位モデルをすすめ、短くは主要な項目だけをコピーする", async ({ page }) => {
  // 1万字を超える詳しいプロンプトにするため、長い解説を差し込む(手元の配信物には解説データがない)
  await page.route("**/content/ja.json", (r) => r.fulfill({ json: { schemaVersion: 1, records: [{ key: "west.planet.sun", locale: "ja", body: "太陽の長い解説。".repeat(1500), sources: [], rights: { status: "owner_original" }, review: "approved" }] } }));
  await page.addInitScript(() => {
    (window as unknown as { copied: string[] }).copied = [];
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t: string) => { (window as unknown as { copied: string[] }).copied.push(t); } } });
  });
  await toResults(page, SYNTHETIC);
  const box = page.locator(".prompt-box");
  await expect(box.getByRole("radio", { name: "詳しく(解説つき)" })).toBeChecked();
  await expect(box.locator(".prompt-length-note")).toContainText("上位モデル");
  await box.getByRole("radio", { name: "短く(主要な項目のみ)" }).check();
  await expect(box.locator(".prompt-length-note")).toContainText("主要な項目の値");
  await page.getByRole("button", { name: "総合的な鑑定" }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { copied: string[] }).copied.length)).toBe(1);
  const t = await page.evaluate(() => (window as unknown as { copied: string[] }).copied[0]!);
  expect(t).toContain("# 鑑定内容");
  expect(t).not.toContain("# 進め方");
  expect(t).not.toContain("〈解説〉");
  expect(t).toContain("ライフパス: 4");
  expect(t.length).toBeLessThan(2000);
});

test("プロンプトの長さ: 1万字未満のタブでは上位モデルをすすめない", async ({ page }) => {
  await toResults(page, SYNTHETIC);
  await page.getByRole("navigation", { name: "体系の切り替え" }).getByRole("link", { name: "西洋占星術", exact: true }).click();
  const note = page.locator(".prompt-box .prompt-length-note");
  await expect(note).toContainText("このプロンプトは約");
  await expect(note).not.toContainText("上位モデル");
});

test("入力画面の説明に5つの体系がそろっている", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator(".lead").first()).toHaveText("西洋占星術、インド占星術、秘教占星術、遺伝子易経、数秘術の計算結果を、一度の入力で確認できます。");
});

test("アプリの外へのリンクは新しいタブで開く", async ({ page }) => {
  await toResults(page, SYNTHETIC);
  const check = async () => {
    const links = await page.locator("a[href]").evaluateAll((as) => as.map((a) => ({ href: a.getAttribute("href")!, target: a.getAttribute("target"), rel: a.getAttribute("rel") })));
    const outside = links.filter((l) => !l.href.startsWith("#"));
    expect(outside.length).toBeGreaterThan(0);
    for (const l of outside) expect(l, l.href).toMatchObject({ target: "_blank", rel: "noopener noreferrer" });
  };
  await check();
  await page.getByRole("link", { name: "ライフワーク 38.1" }).click();
  await check();
  await page.goto("./#about");
  await check();
});

test("遺伝子易経のタブで、活性化の道の自分のラインがわかる", async ({ page }) => {
  const rec = (key: string, title: string, body: string, extra = {}) => ({ key, locale: "ja", title, body, sources: [], rights: { status: "owner_provided" }, review: "approved", ...extra });
  await page.route("**/content/ja.json", (r) => r.fulfill({ json: { schemaVersion: 1, records: [
    rec("gk.profile.guide", "ラインの説明", "説明の本文。", { sections: [{ heading: "6つのライン", body: "節1。" }, { heading: "12種類", body: "節2。" }] }),
    rec("gk.profile.line.1", "名前1", "成長1", { summary: "性質1" }), rec("gk.profile.line.3", "名前3", "成長3", { summary: "性質3" }), rec("gk.profile.line.5", "名前5", "成長5", { summary: "性質5" }),
    rec("gk.profile.pair.1_3", "名前1／名前3", "テーマ13"), rec("gk.profile.pair.3_5", "名前3／名前5", "テーマ35"),
  ] } }));
  await toResults(page, SYNTHETIC);
  await page.goto("./#gene_keys");
  const card = page.locator(".activation-lines");
  // 閉じた状態でも、見出しで自分の組み合わせがわかる
  await expect(card.locator("> summary")).toHaveText("活性化の道のライン: 1/3(名前1／名前3)");
  await card.locator("> summary").click();
  // 合成データはライフワーク 38.1、輝き 48.3
  await expect(card.locator(".lines-pair")).toHaveText("あなたのラインの組み合わせは 1/3(名前1／名前3)です。");
  await expect(card).toContainText("テーマ13");
  await expect(card).toContainText("意識的な性質: 第1ライン 名前1");
  await expect(card).toContainText("ライフワーク 38.1、進化 39.1");
  await expect(card).toContainText("無意識的・身体的な性質: 第3ライン 名前3");
  await expect(card).toContainText("輝き 48.3、目的 21.3");
  await card.locator(".lines-guide > summary").click();
  await expect(card.locator("tr.is-mine")).toHaveCount(3);
  await expect(card.locator("tr", { hasText: "3/5 名前3／名前5" })).not.toHaveClass(/is-mine/);
});

test("解説がなくても、活性化の道のラインの数字は表示する", async ({ page }) => {
  await page.route("**/content/ja.json", (r) => r.fulfill({ json: { schemaVersion: 1, records: [] } }));
  await toResults(page, SYNTHETIC);
  await page.goto("./#gene_keys");
  await expect(page.locator(".activation-lines > summary")).toHaveText("活性化の道のライン: 1/3");
  await page.locator(".activation-lines > summary").click();
  await expect(page.locator(".activation-lines .lines-pair")).toHaveText("あなたのラインの組み合わせは 1/3です。");
  await expect(page.locator(".activation-lines details")).toHaveCount(0);
});

test("遺伝子易経のタブで、スフィアごとの自分のラインと6つのラインの一覧が見られる", async ({ page }) => {
  await page.route("**/content/ja.json", (r) => r.fulfill({ json: { schemaVersion: 1, records: lineRecords() } }));
  await toResults(page, SYNTHETIC);
  await page.goto("./#gene_keys");
  const card = page.locator(".sphere-lines");
  await card.locator("> summary").click();
  // 合成データはライフワーク 38.1、目的 21.3。ブランドはライフワーク、ヴィーナスの道の目的は目的と同じ配置を使う
  await expect(card.locator(".lines-table tbody tr")).toHaveCount(14);
  await expect(card.locator("tr", { hasText: "ブランド(ライフワーク)" })).toContainText("38.1");
  await expect(card.locator("tr", { hasText: "ブランド(ライフワーク)" })).toContainText("brandの1");
  await expect(card.locator("tr", { hasText: "目的(人間関係)" })).toContainText("purpose_venusの3");
  await card.locator(".lines-guide > summary").click();
  await expect(card.locator(".line-list")).toHaveCount(14);
  await expect(card.locator(".line-list li.is-mine")).toHaveCount(14);
  await expect(card.locator(".sphere-block", { hasText: "ブランド(長い名前)" }).locator("li.is-mine")).toHaveText("1brandの1あなた");
  await expect(card).toContainText("道の説明。");
  // スフィアの詳しい解説のページにも、もう一方の道での読み方が出る
  await card.locator("tbody").getByRole("link", { name: "ライフワーク", exact: true }).click();
  await expect(page.getByRole("heading", { name: "brand 第1ライン: brandの1" })).toBeVisible();
});

test("解説がないときは、スフィアごとのラインのカードを出さない", async ({ page }) => {
  await page.route("**/content/ja.json", (r) => r.fulfill({ json: { schemaVersion: 1, records: [] } }));
  await toResults(page, SYNTHETIC);
  await page.goto("./#gene_keys");
  await expect(page.locator(".activation-lines")).toBeVisible();
  await expect(page.locator(".sphere-lines")).toHaveCount(0);
});

test("遺伝子易経のタブの最初に読む順番を案内し、あとの道は閉じておく", async ({ page }) => {
  await page.route("**/content/ja.json", (r) => r.fulfill({ json: { schemaVersion: 1, records: lineRecords() } }));
  await toResults(page, SYNTHETIC);
  await page.goto("./#gene_keys");
  const guide = page.locator(".reading-order");
  await expect(guide.getByRole("heading", { name: "はじめての方へ: 読む順番" })).toBeVisible();
  // 変容活性化の道の4つを、ライフワークから順に並べる
  await expect(guide.locator(".reading-steps li a")).toHaveText(["ライフワーク 38.1", "進化 39.1", "輝き 48.3", "目的 21.3"]);
  await expect(guide.locator(".reading-steps li").first()).toContainText("lifes_workの1");
  await expect(guide.locator(".reading-next li")).toHaveCount(2);
  await expect(guide.locator(".reading-next li").first()).toContainText("次に: ヴィーナスの道");
  await expect(guide.locator(".reading-next li").first()).toContainText("目的(人間関係) → 引き寄せ");
  await expect(guide.locator(".reading-next li").nth(1)).toContainText("その次に: パールの道");
  // 案内はチャートより前にある
  expect(await guide.evaluate((el) => !!(el.compareDocumentPosition(document.querySelector(".gk-chart")!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  // 変容活性化の道の一覧は開いたまま、ヴィーナスの道とパールの道は閉じている
  await expect(page.getByRole("link", { name: /^進化 39\.1/ }).last()).toBeVisible();
  await expect(page.getByRole("link", { name: /^引き寄せ 29\.3/ })).toBeHidden();
  await page.locator("details.card > summary", { hasText: "ヴィーナスの道(5件)" }).click();
  await expect(page.getByRole("link", { name: /^引き寄せ 29\.3/ })).toBeVisible();
  // 案内から解説のページへ進める
  await guide.getByRole("link", { name: "ライフワーク 38.1" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "ライフワーク" })).toBeVisible();
});

test("結果を見たあとに入力をやり直しても、もう一度確認と計算ができる", async ({ page }) => {
  // Safari では、1回目の計算のあとにワーカーの状態が消え、2回目の確認が失敗していた
  await toResults(page, SYNTHETIC);
  await page.getByRole("button", { name: "入力をやり直す" }).click();
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "計算の条件を確認する" })).toBeVisible();
  await page.getByRole("button", { name: "この条件で計算する" }).click();
  await openOverview(page);
  await page.getByRole("button", { name: "入力をやり直す" }).click();
  await page.getByLabel("緯度・経度で入力").check();
  await expect(page.getByLabel("タイムゾーン")).toContainText("Asia/Tokyo");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("原典・書籍はタブの下の1か所にまとめ、解説のページには並べない", async ({ page }) => {
  const rec = (key: string, title: string, sources: object[]) => ({ key, locale: "ja", title, body: `${title}の本文。`, sources, rights: { status: "owner_provided" }, review: "approved" });
  const book = { title: "本A", author: "著者A", url: "https://example.com/a" };
  await page.route("**/content/ja.json", (r) => r.fulfill({ json: { schemaVersion: 1, records: [
    rec("gk.key.38", "第38の鍵", [{ ...book, page: "第38の鍵" }]), rec("gk.key.39", "第39の鍵", [{ ...book, page: "第39の鍵" }]),
    rec("gk.sphere.lifes_work", "ライフワークとは", [{ title: "本B", page: "英語版" }]), rec("gk.sphere.evolution", "進化とは", [{ title: "本B", page: "英語版" }]),
    rec("west.planet.sun", "太陽", []),
  ] } }));
  await toResults(page, SYNTHETIC);
  await page.goto("./#gene_keys");
  const card = page.locator(".sources-card");
  await expect(card.getByRole("heading", { name: "原典・書籍" })).toBeVisible();
  // 同じ本は1回だけ。ページの表記は、どの解説でも同じときだけ残す
  await expect(card.locator("li")).toHaveText([/^本A\(新しいタブで開きます\) 著者A$/, "本B 英語版"]);
  await expect(card.getByRole("link", { name: "本A" })).toHaveAttribute("target", "_blank");
  await page.locator(".items").getByRole("link", { name: /^ライフワーク 38\.1/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "ライフワーク" })).toBeVisible();
  await expect(page.getByText("原典・書籍")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "本A" })).toHaveCount(0);
  // 本を挙げていない体系には、カードを出さない
  await page.goto("./#western");
  await expect(page.getByRole("heading", { level: 1, name: "西洋占星術" })).toBeVisible();
  await expect(page.locator(".sources-card")).toHaveCount(0);
});

test("スフィアの解説のページから、そのスフィアを観照するプロンプトをコピーできる", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "クリップボードの読み取りは Chromium で確かめる");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.route("**/content/ja.json", (r) => r.fulfill({ json: { schemaVersion: 1, records: lineRecords() } }));
  await toResults(page, SYNTHETIC);
  await page.goto("./#gene_keys/purpose");
  await page.getByRole("button", { name: "目的について観照する" }).click();
  await expect(page.getByText("プロンプトと解説をコピーしました。AIに貼り付けてください。")).toBeVisible();
  const t: string = await page.evaluate(() => navigator.clipboard.readText());
  expect(t).toContain("今回は、私の「目的」について観照します。");
  expect(t).toContain("# 観照する内容\n目的: 21.3 第3ライン「purposeの3」、ヴィーナスの道では人間関係から見た目的「purpose_venusの3」");
  expect(t).toContain("purpose_venusの3の本文。");
  expect(t).not.toContain("2000-01-01");
  expect(t).not.toContain("lifes_work");
  // ほかの体系の解説のページには、このボタンを出さない
  await page.goto("./#numerology/life_path");
  await expect(page.getByRole("heading", { level: 1, name: "ライフパス" })).toBeVisible();
  await expect(page.getByRole("button", { name: /について観照する/ })).toHaveCount(0);
});

test("保存できる人数の上限に達したら、古い人を消さずに、保存できないことを伝える", async ({ page }) => {
  await page.goto("./");
  await page.evaluate(() => {
    const draft = { date: "2000-01-01", timeAccuracy: "unknown" };
    localStorage.setItem("birth-profile-people", JSON.stringify(Array.from({ length: 200 }, (_, i) => ({ id: `p${i}`, name: `人${i + 1}`, draft, placeLabel: "" }))));
  });
  await page.reload();
  await expect(page.locator(".people")).toContainText("この端末には200人まで保存できます(いま200人)。");
  await fillBirth(page, { y: "1999", m: "12", d: "31", accuracy: "不明" });
  await page.getByLabel("入力情報をこの端末に保存する").check();
  await page.getByLabel("保存する名前").fill("201人目");
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await page.getByRole("button", { name: "この条件で計算する" }).click();
  await openOverview(page);
  await expect(page.getByRole("alert")).toContainText("保存できるのは200人までです。");
  const names = await page.evaluate(() => (JSON.parse(localStorage.getItem("birth-profile-people")!) as { name: string }[]).map((p) => p.name));
  expect(names).toHaveLength(200);
  expect(names[0]).toBe("人1");
  expect(names).not.toContain("201人目");
});

test("ホーム画面に追加: 入力画面と下の案内から方法の画面へ行け、アイコンとアプリの設定を読み込める", async ({ page, browserName }) => {
  const problems: string[] = [];
  page.on("console", (m) => { if (m.type() === "error" && /manifest|Content Security/i.test(m.text())) problems.push(m.text()); });
  await page.goto("./");
  await page.getByRole("link", { name: "ホーム画面に追加する方法" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "ホーム画面に追加する" })).toBeVisible();
  for (const h of ["iPhone・iPad(Safari)", "Android(Chrome)", "パソコン(Chrome・Edge)", "大切なこと"]) await expect(page.getByRole("heading", { level: 2, name: h })).toBeVisible();
  await expect(page.locator(".install-steps .mine-tag")).toHaveCount(1);
  await expect(page.getByText("読み込んでいます。")).toHaveCount(0);
  await expect(page.getByText("Safari で保存した人は、ホーム画面から開いたときには出てきません。")).toBeVisible();
  await page.getByRole("link", { name: "入力へ戻る" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "出生情報を入力する" })).toBeVisible();
  await page.getByRole("navigation", { name: "サイトの情報" }).getByRole("link", { name: "ホーム画面に追加" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "ホーム画面に追加する" })).toBeVisible();

  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute("href");
  const info = await page.evaluate(async (href) => {
    const url = new URL(href!, location.href);
    const res = await fetch(url);
    const m = await res.json();
    const icons = await Promise.all(m.icons.map(async (i: { src: string }) => (await fetch(new URL(i.src, url))).status));
    const apple = (await fetch(new URL(document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]')!.href))).status;
    return { type: res.headers.get("content-type"), name: m.name, start: new URL(m.start_url, url).pathname, display: m.display, icons, apple };
  }, manifestHref);
  expect(info).toMatchObject({ name: "出生プロフィール", display: "standalone", icons: [200, 200, 200], apple: 200 });
  expect(info.type).toContain("manifest+json");
  expect(info.start).toMatch(/\/profile-lab\/app\/$/);
  if (browserName === "chromium") {
    const cdp = await page.context().newCDPSession(page);
    const r = await cdp.send("Page.getAppManifest") as { errors: unknown[]; url: string };
    expect(r.url).toContain("manifest.webmanifest");
    expect(r.errors).toEqual([]);
  }
  expect(problems).toEqual([]);
});

test("結果の並び: 鑑定結果が先で、コピー、AIプロンプト、セッションの案内の順に続く", async ({ page }) => {
  await toResults(page, SYNTHETIC);
  for (const tab of ["概要", "西洋占星術", "インド占星術", "秘教占星術", "遺伝子易経", "数秘術"]) {
    await page.getByRole("navigation", { name: "体系の切り替え" }).getByRole("link", { name: tab, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: tab === "概要" ? "計算結果の概要" : tab })).toBeVisible();
    const tops = await page.evaluate(() => {
      const y = (e: Element | null | undefined) => e ? e.getBoundingClientRect().top : NaN;
      const shown = Array.from(document.querySelectorAll(".items")).filter((e) => !e.closest("details:not([open])"));
      return [
        y(document.querySelector(".tabs")),
        y(shown.at(0)),
        y(shown.at(-1)),
        y(document.querySelector(".copy-section .copy-btn")),
        y(document.querySelector("#prompt-title")),
        y(document.querySelector(".session-invite")),
      ];
    });
    expect(tops.every(Number.isFinite), `${tab}: ${tops}`).toBe(true);
    expect([...tops].sort((a, b) => a - b), tab).toEqual(tops);
  }
});

test("結果の画面で、短い解説は最初から読め、概要から各体系のすべての結果へ進める", async ({ page }) => {
  const rec = (key: string, body: string) => ({ key, locale: "ja", body, sources: [], rights: { status: "owner_original" }, review: "approved" });
  await page.route("**/content/ja.json", (r) => r.fulfill({ json: { schemaVersion: 1, records: [rec("num.life_path.4", "数秘の解説文。"), rec("gk.sphere.lifes_work", "スフィアの解説文。")] } }));
  await toResults(page, SYNTHETIC);
  await expect(page.getByText("数秘の解説文。")).toBeVisible();
  await expect(page.getByText("スフィアの解説文。")).toBeHidden();
  await page.locator(".item-more > summary", { hasText: "解説を開く" }).first().click();
  await expect(page.getByText("スフィアの解説文。")).toBeVisible();
  await page.getByRole("link", { name: "数秘術の結果をすべて見る" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "数秘術" })).toBeVisible();
  await expect(page.getByText("数秘の解説文。")).toBeVisible();
});

test("どの体系でも総合的な読み解きが先頭にあり、くわしさの選択が全体に効く", async ({ page }) => {
  await toResults(page, SYNTHETIC);
  const nav = page.getByRole("navigation", { name: "体系の切り替え" });
  const card = page.locator(".synthesis-card");
  // 手元の配信物には解説データがないため、概要では読み解きのカードを出さない(見出しだけの空のカードにしない)。本番では出す
  await expect(page.getByRole("heading", { level: 2, name: "体系ごとの主な結果" })).toBeVisible();
  await expect(card).toHaveCount(process.env.E2E_BASE ? 1 : 0);
  for (const [tab, easy, middle] of [
    ["西洋占星術", "まず見るのは、太陽・月・ASC（アセンダント）の3つです。", "太陽は生き方の中心、月は心の動き、ASCは人から見た印象を表します。"],
    ["インド占星術", "星座の区切り方が西洋と違うため、星座が一つ前にずれることがあります。", "実際の星の位置に合わせた黄道帯を使うため、西洋占星術と星座が変わることがあります。"],
    ["数秘術", "見るのは2つの数だけです。", "生年月日をすべて足した数がライフパス、生まれた日を足した数が誕生数です。"],
  ] as const) {
    await nav.getByRole("link", { name: tab, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: tab })).toBeVisible();
    expect(await page.locator("main h2").first().textContent(), tab).toBe("総合的な読み解き");
    await card.getByRole("button", { name: "初めての人", exact: true }).click();
    await expect(card).toContainText(easy);
    await card.getByRole("button", { name: "少し知っている人", exact: true }).click();
    await expect(card).toContainText(middle);
    await expect(card).not.toContainText(easy);
  }
  // 選んだくわしさは、別の体系と読み込み直しのあとも続く
  await nav.getByRole("link", { name: "秘教占星術", exact: true }).click();
  await expect(card.getByRole("button", { name: "少し知っている人", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(card.getByRole("button", { name: "少し知っている人", exact: true })).toHaveAttribute("aria-pressed", "true");
  // 遺伝子易経は観照を大切にするため、読み解きは出さない
  await nav.getByRole("link", { name: "遺伝子易経", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "遺伝子易経" })).toBeVisible();
  await expect(card).toHaveCount(0);
});

/** 「ひと目で見る」を確かめるための、合成の解説データ(2000-01-01 12:00 東京) */
const glanceRecords = () => {
  const rec = (key: string, phrases: Record<string, string>, extra = {}) => ({ key, locale: "ja", body: "本文。", sources: [], rights: { status: "owner_original" }, review: "approved", phrases: Object.fromEntries(Object.entries(phrases).map(([k, text]) => [k, { text, basis: "synthesis" }])), ...extra });
  const signs = ["aries", "taurus", "gemini", "cancer", "leo", "virgo", "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces"];
  return [
    ...signs.flatMap((s) => [
      rec(`west.sign.${s}`, { sun: `太陽の${s}な人`, asc: `印象の${s}な人`, moon: `月の${s}なとき`, venus: "まっすぐ愛する", mars: "一気に走る", mc: "合成の役割", saturn: "人を信じること", trap: "急ぎすぎて疲れがちです。", step: "深呼吸してみる" }),
      rec(`vedic.rashi.${s}`, { want: "合成の願い" }),
      rec(`eso.sign.${s}`, { act: "本当に大切なものを照らす" }),
    ]),
    rec("num.life_path.4", { theme: "土台を築いて形にする", gift: "続ける力", step: "続けたいことを決めてみる", trap: "合成の注意です。" }),
    rec("gk.key.38", {}, { summary: "もがき → 忍耐 → 名誉" }), rec("gk.key.39", {}, { summary: "挑発 → 活力 → 解放" }),
  ];
};

test("計算すると、まず「ひと目で見る」画面が開き、触ると言葉が変わる", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.route("**/content/ja.json", (r) => r.fulfill({ json: { schemaVersion: 1, records: glanceRecords() } }));
  await toConfirm(page, SYNTHETIC);
  await page.getByRole("button", { name: "この条件で計算する" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "あなたは、こんな人" })).toBeVisible();
  const bubble = page.locator(".g-bubble");
  await expect(bubble).toContainText("太陽のcapricornな人");
  await page.getByRole("button", { name: "こころ", exact: true }).click();
  await expect(bubble).toContainText(/ほっとするのは月の.+なとき/);
  await page.getByRole("button", { name: "たましい", exact: true }).click();
  await expect(bubble).toContainText("本当に大切なものを照らすこと");

  // キャラクターの頭の上の星を触っても、同じ言葉が出る
  await page.getByRole("button", { name: "わたし", exact: true }).click();
  const box = (await page.locator(".g-canvas").boundingBox())!;
  await page.locator(".g-canvas").click({ position: { x: box.width / 2, y: box.height * 0.2 } });
  await expect(bubble).toContainText("本当に大切なものを照らすこと");

  // カードの裏に、理由とくわしい画面への入口がある
  await expect(page.getByRole("button", { name: "もどす" })).toHaveCount(0);
  await page.getByRole("button", { name: /^愛し方/ }).click();
  await expect(page.getByText(/^金星が.+座にあるから$/)).toBeVisible();
  await page.getByRole("button", { name: "もどす" }).click();
  await expect(page.getByRole("button", { name: /^愛し方/ })).toBeFocused();

  // 10の星が、4つの力に分かれる
  await expect(page.locator(".g-ball")).toHaveCount(10);
  // 12の場所
  await page.getByRole("button", { name: /^仲間（星/ }).click();
  await expect(page.locator(".g-place-text")).toContainText("仲間と一緒に動くとき");
  // CSP のもとでも12の場所が重ならずに並ぶ
  const spots = await page.locator(".g-place").evaluateAll((list) => list.map((b) => { const r = b.getBoundingClientRect(); return `${Math.round(r.x)},${Math.round(r.y)}`; }));
  expect(new Set(spots).size).toBe(12);
  // 闇から光へ
  const slider = page.getByRole("slider");
  await expect(slider).toHaveAttribute("aria-valuetext", "もがき");
  await slider.fill("100");
  await expect(slider).toHaveAttribute("aria-valuetext", "名誉");
  await page.getByRole("button", { name: "進化", exact: true }).click();
  await expect(slider).toHaveAttribute("aria-valuetext", "挑発");

  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  // くわしい画面と行き来できる
  await page.getByRole("link", { name: "どんな人？ 西洋占星術" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "西洋占星術" })).toBeVisible();
  await page.getByRole("link", { name: "ひと目で見る" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "あなたは、こんな人" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "あなたは、こんな人" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("ひと目で見る: 動きを減らす設定では、最初から止まっている", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await toConfirm(page, SYNTHETIC);
  await page.getByRole("button", { name: "この条件で計算する" }).click();
  await expect(page.getByRole("button", { name: "動かす" })).toBeVisible();
  const shot = () => page.locator(".g-canvas").evaluate((c) => (c as HTMLCanvasElement).toDataURL());
  const first = await shot();
  await page.waitForTimeout(400);
  expect(await shot()).toBe(first);
  await expect(page.locator(".g-ball").first()).toHaveCSS("opacity", "1");
});

test("他の人のプロフィールも見る: どの結果の画面でも上にあり、今の結果を残したまま別の人を計算できる", async ({ page }) => {
  const other = page.getByRole("link", { name: "他の人のプロフィールも見る" });
  await page.goto("./");
  await expect(other).toHaveCount(0);
  await toResults(page, SYNTHETIC);
  // 切り替わった直後は見出しへ移るので、移り終わってから入力する(Firefox で入力が消えるため)
  const openOther = async () => {
    await other.click();
    await expect(page.getByRole("heading", { level: 1, name: "他の人のプロフィールを見る" })).toBeFocused();
  };
  const values = async () => (await page.locator(".items .item strong").allTextContents()).join("|");
  const first = await values();

  // ひと目で見る、概要、体系、解説のどこでも、スクロールせずに見える
  for (const hash of ["#glance", "#overview", "#western", "#numerology/life_path"]) {
    await page.goto(`./${hash}`);
    await expect(other).toBeInViewport();
  }

  // 空の入力欄から始まり、今の結果へ戻れる
  await openOther();
  await expect(other).toHaveCount(0);
  await expect(page.getByLabel("年(西暦)")).toHaveValue("");
  await expect(page.getByText("いまの結果は、次の人を計算すると閉じます。")).toBeVisible();
  await fillBirth(page, { y: "2001", m: "2", d: "3", accuracy: "不明" });
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await expect(page.getByText("2001-02-03").first()).toBeVisible();
  // 確認まで進めても、ブラウザで戻れば前の人の結果のまま
  await page.goBack();
  await page.goto("./#overview");
  expect(await values()).toBe(first);
  await openOther();
  await expect(page.getByLabel("年(西暦)")).toHaveValue("");
  await page.getByRole("link", { name: "いまの結果に戻る" }).click();
  await openOverview(page);
  expect(await values()).toBe(first);

  // 別の人を保存して計算する
  await openOther();
  await fillBirth(page, { y: "2001", m: "2", d: "3", accuracy: "不明" });
  await page.getByLabel("入力情報をこの端末に保存する").check();
  await page.getByLabel("保存する名前").fill("テスト花子");
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await page.getByRole("button", { name: "この条件で計算する" }).click();
  await openOverview(page);
  await expect(page.getByText("表示中: テスト花子")).toBeVisible();
  expect(await values()).not.toBe(first);

  // 入力をやり直すと、表示中の人の入力が入る
  await page.getByRole("button", { name: "入力をやり直す" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "出生情報を入力する" })).toBeVisible();
  await expect(page.getByLabel("年(西暦)")).toHaveValue("2001");

  // 保存した人を選んで開ける。読み込み直しても、別の人の入力は空のまま
  await page.locator(".people-list .person", { hasText: "テスト花子" }).click();
  await openOverview(page);
  await openOther();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "他の人のプロフィールを見る" })).toBeVisible();
  await expect(page.getByLabel("年(西暦)")).toHaveValue("");
  await expect(page.getByRole("link", { name: "テスト花子の結果に戻る" })).toBeVisible();
  await page.locator(".people-list .person", { hasText: "テスト花子" }).click();
  await openOverview(page);
  await expect(page.getByText("表示中: テスト花子")).toBeVisible();
});

test("PDFレポート: 体系ごとに作れ、配置の意味をまとめ、印刷の画面を開ける", async ({ page }) => {
  await page.addInitScript(() => { (window as unknown as { printed: number }).printed = 0; window.print = () => { (window as unknown as { printed: number }).printed++; }; });
  await toResults(page, SYNTHETIC);
  // 概要には、計算できた体系ごとのレポートが並ぶ
  for (const name of ["西洋占星術", "インド占星術", "秘教占星術", "遺伝子易経", "数秘術"]) {
    await expect(page.getByRole("link", { name: `${name}のレポート` })).toHaveAttribute("href", /#report\//);
  }
  // 体系の画面には、その体系のレポートだけがある
  await page.getByRole("link", { name: "遺伝子易経", exact: true }).first().click();
  await expect(page.locator(".report-links a")).toHaveCount(1);
  await page.getByRole("link", { name: "遺伝子易経のレポート" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "遺伝子易経" })).toBeVisible();
  await expect(page.getByText("2000-01-01")).toBeVisible();
  // 持っている鍵が、一覧と一つずつの項目の両方にある
  await expect(page.getByRole("heading", { name: "鍵の一覧" })).toBeVisible();
  await expect(page.locator(".report-item")).toHaveCount(12);
  await expect(page.locator(".report-item-title", { hasText: "ライフワーク" })).toContainText("38.1");
  // 解説データは本番にだけある
  if (process.env.E2E_BASE) await expect(page.getByRole("heading", { name: /^第38の鍵/ })).toBeVisible();
  // チャートも載る。レポートでは押して読む部分を出さない
  const gkChart = page.getByRole("img", { name: /遺伝子易経のチャート/ });
  await expect(gkChart).toBeVisible();
  await expect(gkChart.getByRole("button")).toHaveCount(0);
  await expect(page.locator(".report-chart")).not.toContainText("スフィアを選ぶと");
  // 解説データがあれば、枠に心の闇・天の才・天の光と、ラインの名前が出る
  if (process.env.E2E_BASE) {
    await expect(gkChart).toHaveAttribute("aria-label", /ライフワーク 38\.1\(苦闘、粘り強さ、名誉\)/);
    await expect(page.locator(".report-chart .gk-line").first()).toHaveText("「創造する人」");
    await expect(page.locator(".report-chart .gk-line", { hasText: "天職「" })).toHaveCount(1);
    await expect(page.locator(".report-chart .gk-line", { hasText: "コア「" })).toHaveCount(1);
  }
  await expect(page).toHaveTitle("出生プロフィール_遺伝子易経");
  await page.getByRole("button", { name: "PDFで保存する" }).click();
  expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);

  // 印刷では、サイトの上下と操作の部分を出さない
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".site-header")).toBeHidden();
  await expect(page.locator(".report-tools")).toBeHidden();
  await expect(page.locator(".report-cover h1")).toBeVisible();
  await expect(page.locator(".report-chart .gk-chart")).toBeVisible();
  await page.emulateMedia({ media: "screen" });

  // 占星術のレポートにもチャートがあり、数秘術にはない
  for (const [id, name] of [["western", /西洋占星術の出生チャート/], ["vedic", /ラーシ・チャート/], ["esoteric", /秘教占星術の出生チャート/]] as const) {
    await page.goto(`./#report/${id}`);
    await expect(page.locator(".report-chart").getByRole(id === "vedic" ? "group" : "img", { name })).toBeVisible();
    await expect(page.locator(".report-chart")).not.toContainText("押すと");
  }
  await page.goto("./#report/numerology");
  await expect(page.locator(".report-cover h1")).toBeVisible();
  await expect(page.locator(".report-chart")).toHaveCount(0);

  // 西洋占星術は、天体ごとの項目と、2回目からは同じ解説を繰り返さない案内
  await page.goto("./#report/western");
  await expect(page.getByRole("heading", { level: 1, name: "西洋占星術" })).toBeVisible();
  await expect(page.locator(".report-item-title", { hasText: "太陽" }).first()).toContainText("山羊座");
  expect(await page.locator(".report-item").count()).toBeGreaterThan(12);
  // 戻ると、ページの題名も元に戻る
  await page.getByRole("link", { name: "西洋占星術の結果へ戻る" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "西洋占星術" })).toBeVisible();
  await expect(page).not.toHaveTitle(/_西洋占星術/);
  await page.goto("./#report/unknown");
  await expect(page.getByRole("heading", { level: 1, name: "レポートが見つかりません" })).toBeVisible();
});

test("ひと目で見る: いちばん上から、概要と各体系の画面へすぐに移れる", async ({ page }) => {
  await toResults(page, SYNTHETIC);
  await page.goto("./#glance");
  const jump = page.getByRole("navigation", { name: "くわしい分析へ" });
  for (const [name, heading] of [["概要", "計算結果の概要"], ["西洋占星術", "西洋占星術"], ["インド占星術", "インド占星術"], ["秘教占星術", "秘教占星術"], ["数秘術", "数秘術"], ["遺伝子易経", "遺伝子易経"]] as const) {
    await page.goto("./#glance");
    await expect(jump.getByRole("link", { name, exact: true })).toBeInViewport();
    await jump.getByRole("link", { name, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  }
});
