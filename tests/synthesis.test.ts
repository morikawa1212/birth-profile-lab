// SPDX-License-Identifier: AGPL-3.0-or-later
// 秘教占星術の総合的な読み解き。太陽12星座 × ASC12星座のすべてで、3段階の文章が崩れないことを確かめる。
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { SIGN_IDS, SIGNS } from "../src/core/zodiac";
import type { UtcParts } from "../src/core/types";
import { calculate } from "../src/engine/calculate";
import type { EsotericData } from "../src/modules/esoteric/index";
import type { ContentMap, ContentRecord } from "../src/ui/content";
import { buildSynthesis } from "../src/ui/esotericSynthesis";
import { synthesisText } from "../src/ui/synthesisParts";
import { LEVELS, sentences, type Level } from "../src/ui/readingLevel";
import { resolveBirth } from "../src/time/resolve";
import type { TzData } from "../src/time/tz";
import { engine, TODAY } from "./helpers";

const TZ: TzData = JSON.parse(fs.readFileSync(new URL("../public/data/tzdata.json", import.meta.url), "utf8"));
const chart = async (date: string, time: string, place = true): Promise<EsotericData> => {
  const ctx = resolveBirth({ date, time, timezone: "Asia/Tokyo", ...(place ? { place: { lat: 35.6812, lon: 139.7671 } } : {}) }, TZ, { today: TODAY, toJdUt: (u: UtcParts) => engine.utcToJdUt(u) });
  return (await calculate(ctx, engine, ["esoteric"])).esoteric!.data as EsotericData;
};

const rec = (key: string, phrases: Record<string, string>): [string, ContentRecord] => [key, {
  key, locale: "ja", body: "本文", sources: [], rights: { status: "owner_original" }, review: "approved",
  phrases: Object.fromEntries(Object.entries(phrases).map(([k, text]) => [k, { text, basis: "synthesis" as const }])),
}];
const KEYS = ["tool", "westSun", "leave", "goal", "act", "mission", "westAsc", "step", "give", "luggage", "same", "manner"];
const dummy: ContentMap = new Map([
  ...SIGN_IDS.map((s, i) => rec(`eso.sign.${s}`, {
    ...Object.fromEntries(KEYS.map((k) => [k, `${SIGNS[i]}の${k}`])),
    toolText: "道具の一文目です。道具の二文目です。", goalText: "目的の文です。", luggageText: "荷物の一文目です。荷物の二文目です。", release: "下ろし方です。", discipleRay: "光線の結びつきです。",
  })),
  ...["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto", "earth", "vulcan"].map((b) => rec(`eso.planet.${b}`, { ...(b === "earth" || b === "vulcan" ? {} : { everydayPower: `${b}のふだんの` }), soulPower: `${b}の魂の` })),
]);

/** 本物の解説は別のフォルダで管理しているため、CONTENT_JSON で場所を渡したときだけ使う */
const content: ContentMap = process.env.CONTENT_JSON
  ? new Map((JSON.parse(fs.readFileSync(process.env.CONTENT_JSON, "utf8")) as { records: ContentRecord[] }).records.map((r) => [r.key, r]))
  : dummy;
const LEVEL_IDS = LEVELS.map((l) => l.id);
const text = (d: EsotericData, level: Level, c: ContentMap = content) => synthesisText(buildSynthesis(d, c, level));
const id = (d: EsotericData) => `${d.points.sun!.position.sign}×${d.points.asc?.position.sign ?? "ASCなし"}`;

const charts: EsotericData[] = [];
const DATES = ["2001-01-28", "2001-02-27", "2001-03-28", "2001-04-30", "2001-05-30", "2001-06-29", "2001-07-31", "2001-08-30", "2001-09-30", "2001-10-29", "2001-11-27", "2001-12-27"];
for (const date of DATES) for (let h = 0; h < 24; h++) charts.push(await chart(date, `${String(h).padStart(2, "0")}:20`));
const find = (f: (d: EsotericData) => boolean): EsotericData => {
  const d = charts.find(f);
  if (!d) throw new Error("該当する配置がない");
  return d;
};

describe("総合的な読み解き", () => {
  it("太陽12星座 × ASC12星座の144通りを3段階で作り、文が崩れない", () => {
    expect(new Set(charts.map(id)).size).toBe(144);
    for (const d of charts) for (const level of LEVEL_IDS) {
      const t = text(d, level);
      const name = `${id(d)} ${level}`;
      for (const x of ["undefined", "null", "NaN", "「」", "。。", "、、", "、。", "考えられます", "かもしれ", "原典", "独自の考察", "根拠:", "ハイアラーキ", "ベイリー"]) expect(t, name).not.toContain(x);
      for (const line of t.split("\n")) expect(sentences(line.replace(/^(◇ |【.*】|\d\. )/, "")).length, `${name}: ${line}`).toBeLessThanOrEqual(1);
      const lines = t.split("\n").filter((x) => x.endsWith("。"));
      expect(new Set(lines).size, `${name}: ${lines.filter((x, i) => lines.indexOf(x) !== i).join()}`).toBe(lines.length);
    }
  });
  it("くわしさで文章が変わり、初めての人には専門の言葉を出さない", () => {
    for (const d of charts) {
      const [easy, middle, expert] = LEVEL_IDS.map((l) => text(d, l)) as [string, string, string];
      for (const x of ["ハウス", "光線", "十字", "支配星", "°", "パーソナリティ"]) expect(easy, id(d)).not.toContain(x);
      for (const x of ["ハウス", "通常の支配星", "秘教的支配星", "光線"]) expect(middle, id(d)).toContain(x);
      expect(middle).not.toContain("十字");
      expect(expert).toMatch(/十字/);
      expect(easy.length).toBeLessThan(middle.length);
      expect(middle.length).toBeLessThan(expert.length);
    }
  });
  it("光線を本人のものと判定しない", () => {
    for (const level of ["middle", "expert"] as const) expect(text(charts[0]!, level)).toContain("あなた自身の魂の光線を決めるものではありません");
  });
  it("支配星が同じ獅子座・蠍座・山羊座でも、太陽とASCが同じ星座なら力の使い道の違いとして読む", () => {
    for (const s of ["leo", "scorpio", "capricorn"]) {
      const d = find((x) => x.points.asc!.position.signId === s && x.points.sun!.position.signId === s);
      const t = text(d, "middle");
      expect(t).toContain("同じ力を、ふだんの自分のためにも魂のためにも使えます。");
      expect(t).not.toContain("【ずれるところ】");
    }
  });
  it("牡牛座のASCでは、ヴァルカンの位置を推測しない", () => {
    const t = text(find((x) => x.points.asc!.position.signId === "taurus"), "expert");
    expect(t).toContain("ヴァルカンは位置が分からないため、星座とハウスは読みません。");
    expect(t).not.toMatch(/ヴァルカン .*座/);
  });
  it("乙女座のASCでは、支配星の月と荷物の月を分ける", () => {
    expect(text(find((x) => x.points.asc!.position.signId === "virgo"), "middle")).toContain("荷物としての月とは分けて読みます。");
  });
  it("出生地がなければ、ASCを推測せずに1枚目だけを読む", async () => {
    const d = await chart("2001-04-30", "12:00", false);
    for (const level of LEVEL_IDS) {
      const t = text(d, level);
      expect(t).toContain("生まれた場所");
      expect(t).not.toContain("2枚目");
      expect(t).not.toContain("今回の人生の課題");
      expect(t).not.toContain("undefined");
    }
  });
  it("解説データがなくても壊れない", () => {
    for (const d of charts.slice(0, 48)) for (const level of LEVEL_IDS) {
      const t = text(d, level, new Map());
      expect(t).not.toMatch(/undefined|「」|。。/);
    }
  });
});

describe("一文ずつ分ける", () => {
  it("かぎ括弧の中の句点では分けない", () => {
    expect(sentences("一つ目です。「行く。戻る」と言います。三つ目")).toEqual(["一つ目です。", "「行く。戻る」と言います。", "三つ目"]);
  });
});
