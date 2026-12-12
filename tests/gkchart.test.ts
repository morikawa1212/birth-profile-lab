// SPDX-License-Identifier: AGPL-3.0-or-later
// 遺伝子易経のチャートの枠に出す言葉(心の闇・天の才・天の光と、そのスフィアでのラインの名前)を、解説から正しく取り出すことを確かめる。
import { describe, expect, it } from "vitest";
import { calculate } from "../src/engine/calculate";
import type { GeneKeysData } from "../src/modules/gene_keys/index";
import type { ContentMap, ContentRecord } from "../src/ui/content";
import { keyStages, sphereLineName } from "../src/ui/charts/ModuleCharts";
import { BASE, engine, norm } from "./helpers";

const r = await calculate(norm(BASE, [2000, 1, 1, 3, 0, 0]), engine, ["gene_keys"]);
const m = r.gene_keys!;
const d = m.data as GeneKeysData;
const item = (id: string) => m.items.find((i) => i.id === id);
const rec = (key: string, x: { title?: string; summary?: string }): [string, ContentRecord] => [key, { key, locale: "ja", body: null, sources: [], rights: { status: "owner_original" }, review: "approved", ...x }];

describe("遺伝子易経のチャートの言葉", () => {
  it("鍵の要約から、心の闇・天の才・天の光の3つを取り出す", () => {
    const key = d.spheres.lifes_work!.key;
    const content: ContentMap = new Map([rec(`gk.key.${key}`, { summary: "闇の言葉 → 才の言葉 →  光の言葉 " })]);
    expect(keyStages(item("lifes_work"), content)).toEqual(["闇の言葉", "才の言葉", "光の言葉"]);
  });

  it("要約が3つに分かれていないときや、解説がないときは何も出さない", () => {
    const key = d.spheres.lifes_work!.key;
    expect(keyStages(item("lifes_work"), new Map([rec(`gk.key.${key}`, { summary: "ひとつだけ" })]))).toEqual([]);
    expect(keyStages(item("lifes_work"), new Map())).toEqual([]);
    expect(keyStages(undefined, new Map())).toEqual([]);
  });

  it("ラインの名前は、そのスフィアのそのラインの解説の見出しから取る", () => {
    for (const id of ["lifes_work", "vocation", "core", "purpose"]) {
      const line = d.spheres[id]!.line;
      const content: ContentMap = new Map([
        rec(`gk.sphere.${id}.line.${line}`, { title: `見出し 第${line}ライン: 名前${id}` }),
        // ほかのラインの見出しは使わない
        rec(`gk.sphere.${id}.line.${(line % 6) + 1}`, { title: "ちがう: 別の名前" }),
      ]);
      expect(sphereLineName(id, item(id), content)).toBe(`名前${id}`);
      expect(sphereLineName(id, item(id), new Map())).toBe("");
    }
  });
});
