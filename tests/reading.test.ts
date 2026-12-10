// SPDX-License-Identifier: AGPL-3.0-or-later
// 西洋占星術・インド占星術・数秘術・概要の読み解き。いろいろな配置で、3段階の文章が崩れないことを確かめる。
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { SIGN_IDS, SIGNS } from "../src/core/zodiac";
import type { ModuleResult, UtcParts } from "../src/core/types";
import { calculate } from "../src/engine/calculate";
import { dignity } from "../src/ui/vedicSynthesis";
import type { ContentMap, ContentRecord } from "../src/ui/content";
import { itemReading } from "../src/ui/itemReading";
import { moduleSynthesis, overviewSynthesis } from "../src/ui/moduleSynthesis";
import { LEVELS, sentences } from "../src/ui/readingLevel";
import { synthesisText } from "../src/ui/synthesisParts";
import { resolveBirth } from "../src/time/resolve";
import type { TzData } from "../src/time/tz";
import { engine, norm, TODAY } from "./helpers";

const TZ: TzData = JSON.parse(fs.readFileSync(new URL("../public/data/tzdata.json", import.meta.url), "utf8"));
type Results = Readonly<Record<string, ModuleResult>>;
const calc = async (date: string, time: string | undefined, place = true): Promise<Results> => {
  const ctx = resolveBirth({ date, ...(time ? { time } : {}), timezone: "Asia/Tokyo", ...(place ? { place: { lat: 35.6812, lon: 139.7671 } } : {}) }, TZ, { today: TODAY, toJdUt: (u: UtcParts) => engine.utcToJdUt(u) });
  return calculate(ctx, engine, ["western", "vedic", "esoteric", "gene_keys", "numerology"]);
};

const rec = (key: string, names: readonly string[]): [string, ContentRecord] => [key, {
  key, locale: "ja", body: "本文", sources: [], rights: { status: "owner_original" }, review: "approved",
  phrases: Object.fromEntries(names.map((n) => [n, { text: /^(moonReact|trap|grow|care)$/.test(n) ? `${key}の${n}です。` : `${key}の${n}`, basis: "synthesis" as const }])),
}];
const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const PLANETS = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"];
const dummy: ContentMap = new Map([
  ...SIGN_IDS.map((s) => rec(`west.sign.${s}`, ["sun", "asc", "moon", "moonReact", "mercury", "venus", "mars", "jupiter", "saturn", "mc", "trap", "step"])),
  ...PLANETS.map((p) => rec(`west.planet.${p}`, ["theme"])),
  ...SIGN_IDS.map((s) => rec(`vedic.rashi.${s}`, ["nature", "lagna", "moon", "want", "have"])),
  ...[...PLANETS.slice(0, 7), "rahu", "ketu"].map((g) => rec(`vedic.graha.${g}`, ["theme", "power"])),
  ...range(12).map((n) => rec(`vedic.bhava.${n}`, ["scene"])),
  ...range(27).map((n) => rec(`vedic.nakshatra.${n}`, ["gift", "care", "step"])),
  ...[...range(9), 11, 22, 33].map((n) => rec(`num.life_path.${n}`, ["theme", "gift", "trap", "grow", "step"])),
  ...[...range(9), 11, 22].map((n) => rec(`num.birthday.${n}`, ["talent"])),
  ...SIGN_IDS.map((s) => rec(`eso.sign.${s}`, ["goal"])),
]);
/** 本物の解説は別のフォルダで管理しているため、CONTENT_JSON で場所を渡したときだけ使う */
const REAL = process.env.CONTENT_JSON;
const content: ContentMap = REAL
  ? new Map((JSON.parse(fs.readFileSync(REAL, "utf8")) as { records: ContentRecord[] }).records.map((r) => [r.key, r]))
  : dummy;
const IDS = ["western", "vedic", "numerology"] as const;
const LEVEL_IDS = LEVELS.map((l) => l.id);

const all: [string, Results][] = [];
for (let i = 0; i < 150; i++) {
  const t = new Date(Date.UTC(1950, 0, 1) + i * 173.7 * 86400000 + i * 97 * 60000).toISOString();
  all.push([`${t.slice(0, 10)} ${t.slice(11, 16)}`, await calc(t.slice(0, 10), t.slice(11, 16))]);
}
const noPlace = await calc("2001-04-30", "12:00", false);
// 画面からは時刻不明でも0時0分で計算する。ここは、時刻がまったく渡らないときも壊れないことの確認
const noTime: Results = await calculate(norm({ date: "2001-04-30", timeAccuracy: "unknown" }), engine, ["western", "vedic", "esoteric", "gene_keys", "numerology"]);

const check = (t: string, name: string) => {
  for (const x of ["undefined", "null", "NaN", "「」", "。。", "、、", "、。", "かもしれ", "考えられます", "必ず", "力力", "ことこと"]) expect(t, name).not.toContain(x);
  for (const line of t.split("\n")) expect(sentences(line.replace(/^(◇ |【.*?】|\d\. )/, "")).length, `${name}: ${line}`).toBeLessThanOrEqual(1);
};
const textOf = (r: Results, id: string, level: typeof LEVEL_IDS[number], c = content) => synthesisText(id === "overview" ? overviewSynthesis(r, c, level) : moduleSynthesis(r[id]!, c, level));

describe("体系ごとの総合的な読み解き", () => {
  it("150通りの配置 × 3段階で文が崩れず、同じ文をくり返さない", () => {
    for (const [name, r] of all) for (const id of [...IDS, "overview"]) for (const level of LEVEL_IDS) {
      const t = textOf(r, id, level);
      expect(t.length, `${name} ${id}`).toBeGreaterThan(100);
      check(t, `${name} ${id} ${level}`);
      const lines = t.split("\n").filter((x) => x.endsWith("。"));
      const twice = lines.filter((x, i) => lines.indexOf(x) !== i);
      expect(twice, `${name} ${id} ${level}`).toEqual([]);
    }
  });
  it("くわしいほど長くなり、初めての人には専門の言葉を出さない", () => {
    for (const [name, r] of all) {
      for (const id of [...IDS, "overview"]) {
        const [easy, middle, expert] = LEVEL_IDS.map((l) => textOf(r, id, l)) as [string, string, string];
        for (const x of ["ハウス", "室", "MC", "°", "逆行", "アスペクト", "オーブ", "支配星", "パーダ", "マスターナンバー", "元素"]) expect(easy, `${name} ${id}`).not.toContain(x);
        if (id !== "overview") expect(easy.length, `${name} ${id}`).toBeLessThan(middle.length);
        expect(middle.length, `${name} ${id}`).toBeLessThan(expert.length);
      }
    }
  });
  it("出生地がなければ、ASC・ラグナ・ハウスを推測しない", () => {
    for (const level of LEVEL_IDS) {
      const west = textOf(noPlace, "western", level);
      expect(west).toContain("ASCを知るには、生まれた場所が必要です。");
      expect(west).not.toMatch(/ハウス|MC/);
      const vedic = textOf(noPlace, "vedic", level);
      expect(vedic).toContain("ラグナを知るには、生まれた場所が必要です。");
      expect(vedic).not.toMatch(/第\d+室/);
      expect(textOf(noPlace, "overview", level)).toContain("生まれた場所を入れると読めます");
      for (const id of [...IDS, "overview"]) check(textOf(noPlace, id, level), id);
    }
  });
  it("時刻がなければ、数秘術だけを読む", () => {
    for (const level of LEVEL_IDS) {
      expect(textOf(noTime, "western", level)).toBe("");
      expect(textOf(noTime, "vedic", level)).toBe("");
      expect(textOf(noTime, "numerology", level)).toContain("人生のテーマ");
      expect(textOf(noTime, "overview", level).match(/生まれた時刻を入れると読めます/g)?.length).toBe(4);
    }
  });
  it("解説データがなくても壊れない", () => {
    for (const r of [all[0]![1], noPlace, noTime]) for (const id of [...IDS, "overview"]) for (const level of LEVEL_IDS) {
      expect(textOf(r, id, level, new Map())).not.toMatch(/undefined|「」|。。/);
    }
  });
});

describe("項目ごとの短い読み解き", () => {
  it("天体・ASC・角度・ラグナ・ナクシャトラのすべてに文がある", () => {
    for (const [name, r] of all.slice(0, 60)) for (const id of ["western", "vedic"]) for (const item of r[id]!.items) for (const level of LEVEL_IDS) {
      const lines = itemReading(item, content, level);
      expect(lines.length, `${name} ${id} ${item.id}`).toBeGreaterThan(0);
      check(lines.join("\n"), `${name} ${item.id}`);
    }
  });
  it("解説データがなければ空にして、元の解説に任せる", () => {
    for (const item of all[0]![1].western!.items) expect(itemReading(item, new Map(), "easy")).toEqual([]);
  });
});

describe("インド占星術の星の強さ", () => {
  it("高揚・自分の星座・減衰を伝統的な対応のとおりに見分ける", () => {
    const s = (name: typeof SIGNS[number]) => SIGNS.indexOf(name);
    expect(dignity("sun", s("牡羊座"))).toBe("高揚");
    expect(dignity("sun", s("天秤座"))).toBe("減衰");
    expect(dignity("sun", s("獅子座"))).toBe("自分の星座");
    expect(dignity("saturn", s("天秤座"))).toBe("高揚");
    expect(dignity("saturn", s("牡羊座"))).toBe("減衰");
    expect(dignity("mercury", s("乙女座"))).toBe("高揚");
    expect(dignity("jupiter", s("山羊座"))).toBe("減衰");
    expect(dignity("venus", s("双子座"))).toBeNull();
    expect(dignity("rahu", 1)).toBeNull();
  });
});

if (process.env.PRINT) it("見本", async () => {
  const r = await calc("1985-05-05", "16:30");
  for (const id of ["overview", ...IDS]) for (const l of LEVEL_IDS) console.log(`##### ${id} ${l}\n${textOf(r, id, l)}`);
  for (const id of ["western", "vedic"]) for (const l of ["easy", "middle"] as const) console.log(`##### items ${id} ${l}\n` + r[id]!.items.map((i) => `${i.label} ${i.display} → ${itemReading(i, content, l).join("")}`).join("\n"));
});
