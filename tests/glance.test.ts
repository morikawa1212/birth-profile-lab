// SPDX-License-Identifier: AGPL-3.0-or-later
// 「ひと目で見る」画面の中身。どの生まれでも作れて、計算結果と合い、足りない入力を推測しないことを確かめる。
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import type { ModuleResult, UtcParts } from "../src/core/types";
import { calculate } from "../src/engine/calculate";
import type { WesternData } from "../src/modules/western/index";
import { resolveBirth } from "../src/time/resolve";
import type { TzData } from "../src/time/tz";
import type { ContentMap, ContentRecord } from "../src/ui/content";
import { bump } from "../src/ui/glance/creature";
import { buildGlance, ELEMENTS } from "../src/ui/glance/model";
import { callName } from "../src/ui/glance/Glance";
import { phraseBreaks } from "../src/ui/glance/Words";
import { engine, norm, TODAY } from "./helpers";

const TZ: TzData = JSON.parse(fs.readFileSync(new URL("../public/data/tzdata.json", import.meta.url), "utf8"));
const calc = async (date: string, time: string | undefined, place = true, lat = 35.6812): Promise<Readonly<Record<string, ModuleResult>>> => {
  const ctx = resolveBirth({ date, ...(time ? { time } : {}), timezone: "Asia/Tokyo", ...(place ? { place: { lat, lon: 139.7671 } } : {}) }, TZ, { today: TODAY, toJdUt: (u: UtcParts) => engine.utcToJdUt(u) });
  return calculate(ctx, engine, ["western", "vedic", "esoteric", "gene_keys", "numerology"]);
};
const REAL = process.env.CONTENT_JSON;
const real: ContentMap | null = REAL ? new Map((JSON.parse(fs.readFileSync(REAL, "utf8")) as { records: ContentRecord[] }).records.map((r) => [r.key, r])) : null;
const none: ContentMap = new Map();

const births: Readonly<Record<string, ModuleResult>>[] = [];
for (let i = 0; i < 120; i++) {
  const t = new Date(Date.UTC(1950, 0, 1) + i * 217.3 * 86400000 + i * 97 * 60000).toISOString();
  births.push(await calc(t.slice(0, 10), t.slice(11, 16)));
}

describe("ひと目で見る", () => {
  it("星の数と場所が、計算結果と合う", () => {
    for (const m of births) {
      const w = m.western!.data as WesternData;
      const g = buildGlance(m, none);
      expect(g.look.drops).toHaveLength(10);
      g.energy!.counts.forEach((x, i) => {
        expect(x.id).toBe(ELEMENTS[i]);
        expect(x.stars).toHaveLength(Object.values(w.planets).filter((p) => p.signIndex % 4 === i).length);
      });
      expect(g.look.face).toBe(ELEMENTS[w.ascendant!.signIndex % 4]);
      expect(g.look.heart).toBe(ELEMENTS[w.planets.moon!.signIndex % 4]);
      for (const p of g.places!.petals) expect(p.count).toBe(Object.values(w.planets).filter((x) => x.house === p.house).length);
      const main = g.energy!.counts.find((x) => x.id === g.look.main)!;
      expect(main.stars.length).toBe(Math.max(...g.energy!.counts.map((x) => x.stars.length)));
      for (const t of [g.energy!.headline, g.places!.headline, g.places!.scene, ...g.secrets.map((s) => s.text)]) expect(t).not.toMatch(/undefined|null|「」/);
    }
  });
  it("場所や時刻がないときは推測しない", async () => {
    const noPlace = buildGlance(await calc("2001-04-30", "12:00", false), real ?? none);
    expect(noPlace.missing).toBe("place");
    expect([noPlace.look.face, noPlace.look.star, noPlace.places]).toEqual([null, false, null]);
    expect(noPlace.parts.map((p) => p.id)).not.toContain("face");
    expect(noPlace.cards.map((c) => c.id)).not.toContain("role");
    const noTime = buildGlance(await calculate(norm({ date: "2001-04-30", timeAccuracy: "unknown" }), engine), real ?? none);
    expect(noTime.missing).toBe("time");
    expect([noTime.look.main, noTime.look.heart, noTime.energy, noTime.places, noTime.lights.length]).toEqual([null, null, null, null, 0]);
    // 極圏ではハウスを出さない
    expect(buildGlance(await calc("2001-04-30", "12:00", true, 68), none).places).toBeNull();
  });
  it("解説がなくても壊れず、空の言葉を並べない", () => {
    const g = buildGlance(births[0]!, none);
    expect([g.parts, g.road, g.cards, g.lights]).toEqual([[], [], [], []]);
  });
  it.runIf(real)("本物の解説では、どの生まれでも言葉がそろい、短い", () => {
    for (const m of births) {
      const g = buildGlance(m, real!);
      expect(g.parts).toHaveLength(4);
      expect(g.road).toHaveLength(4);
      expect(g.cards).toHaveLength(6);
      expect(g.lights).toHaveLength(4);
      for (const t of [...g.parts.map((p) => p.text), ...g.road.map((s) => s.text), ...g.cards.map((c) => c.text)]) {
        expect(t, t).not.toMatch(/undefined|null|ことこと|。|人人/);
        expect(t.length, t).toBeLessThanOrEqual(30);
      }
    }
  });
  it("からだの形はライフパスの数だけふくらむ", () => {
    for (const n of [3, 4, 5, 6, 7, 8, 9, 11, 22, 33]) {
      const N = 5000;
      const v = Array.from({ length: N }, (_, i) => bump(n, (i / N) * Math.PI * 2));
      expect(v.filter((x, i) => x > v[(i + N - 1) % N]! && x >= v[(i + 1) % N]!).length, `${n}`).toBe(n);
    }
  });
  it("保存した名前を自然に呼ぶ", () => {
    expect(["", "自分", "あおい", "あおいちゃん", "山田先生", "お母さん"].map(callName)).toEqual(["あなた", "あなた", "あおいさん", "あおいちゃん", "山田先生", "お母さん"]);
  });
  it("文節の切れ目で改行し、最後の1文字だけを残さない", () => {
    expect(phraseBreaks("静かな海辺で手紙を書く人")).toEqual(["静かな", "海辺で", "手紙を", "書く人"]);
    expect(phraseBreaks("行き先を決めたらゆっくり歩く")).toEqual(["行き先を", "決めたら", "ゆっくり歩く"]);
    expect(phraseBreaks("右へ動かすと、光になる").join("")).toBe("右へ動かすと、光になる");
  });
});
