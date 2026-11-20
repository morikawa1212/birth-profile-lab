// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { calculate } from "../src/engine/calculate";
import type { GeneKeysData } from "../src/modules/gene_keys/index";
import { activationLines, LINE_PAIRS } from "../src/ui/charts/ActivationLines";
import { BASE, engine, norm } from "./helpers";

describe("活性化の道のライン", () => {
  it("ライフワークと進化、輝きと目的は同じラインで、組み合わせは12種類のどれかになる", async () => {
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) {
      // 1930年から約86日おきに、時刻をずらして確かめる
      const t = Date.UTC(1930, 0, 1) + i * 86.37 * 86400000;
      const u = new Date(t), iso = u.toISOString();
      // 入力の時刻をそのままUTCとして扱う(ラインの関係を見るだけなので、地方時との差は問わない)
      const r = await calculate(norm({ ...BASE, date: iso.slice(0, 10), time: iso.slice(11, 16) }, [u.getUTCFullYear(), u.getUTCMonth() + 1, u.getUTCDate(), u.getUTCHours(), u.getUTCMinutes(), 0]), engine, ["gene_keys"]);
      const d = r.gene_keys!.data as GeneKeysData;
      const l = activationLines(d)!;
      expect(d.spheres.evolution!.line).toBe(l.conscious);
      expect(d.spheres.purpose!.line).toBe(l.unconscious);
      expect(LINE_PAIRS).toContain(l.pair);
      seen.add(l.pair);
    }
    expect(seen.size).toBe(12);
  });
});
