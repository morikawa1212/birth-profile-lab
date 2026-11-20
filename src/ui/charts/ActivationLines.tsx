// SPDX-License-Identifier: AGPL-3.0-or-later
// 活性化の道のライン。ライフワーク・進化(出生時の太陽と地球)と、輝き・目的(出生前の太陽と地球)のラインの組み合わせを示す。
// 呼び名と説明は解説データ(gk.profile.*)から引く。解説がないときは、ラインの数字だけを示す。
import type { ModuleResult } from "../../core/types";
import type { GeneKeysData } from "../../modules/gene_keys/index";
import type { ContentMap } from "../content";
import { MiniMarkdown } from "../MiniMarkdown";

const LINES = [1, 2, 3, 4, 5, 6] as const;
/** 太陽の88度の差から生じる12種類。前が意識的な性質、後ろが無意識的な性質 */
export const LINE_PAIRS = ["1/3", "1/4", "2/4", "2/5", "3/5", "3/6", "4/6", "4/1", "5/1", "5/2", "6/2", "6/3"] as const;

/** 活性化の道のラインの組み合わせ。太陽と地球は正反対にあるため、ライフワークと進化、輝きと目的はそれぞれ同じラインになる */
export function activationLines(d: GeneKeysData): { conscious: number; unconscious: number; pair: string } | null {
  const conscious = d.spheres.lifes_work?.line, unconscious = d.spheres.radiance?.line;
  return conscious && unconscious ? { conscious, unconscious, pair: `${conscious}/${unconscious}` } : null;
}

export function ActivationLines({ module: m, content }: { module: ModuleResult; content: ContentMap }) {
  const d = m.data as GeneKeysData;
  const lines = activationLines(d);
  if (!lines) return null;
  const { conscious, unconscious, pair } = lines;
  const line = (n: number) => content.get(`gk.profile.line.${n}`);
  const pairKey = (p: string) => `gk.profile.pair.${p.replace("/", "_")}`;
  const own = content.get(pairKey(pair));
  const guide = content.get("gk.profile.guide");
  const value = (id: string) => d.spheres[id]?.value ?? "";
  const rows = [
    { role: "意識的な性質", n: conscious, where: `ライフワーク ${value("lifes_work")}、進化 ${value("evolution")}` },
    { role: "無意識的・身体的な性質", n: unconscious, where: `輝き ${value("radiance")}、目的 ${value("purpose")}` },
  ];
  const mine = (n: number) => [n === conscious ? "意識的" : "", n === unconscious ? "無意識的" : ""].filter(Boolean).join("・");
  return (
    <section class="card activation-lines" aria-labelledby="activation-lines-title">
      <h2 id="activation-lines-title">活性化の道のライン</h2>
      <p class="lines-pair">あなたのラインの組み合わせは <strong>{pair}</strong>{own?.title ? `(${own.title})` : ""}です。</p>
      {own?.body && <p>{own.body}</p>}
      <dl class="lines-own">
        {rows.map((r) => (
          <div key={r.role}>
            <dt>{r.role}: 第{r.n}ライン{line(r.n)?.title ? ` ${line(r.n)!.title}` : ""}<small>{r.where}</small></dt>
            {line(r.n) && <dd>{line(r.n)!.summary}<br />{line(r.n)!.body}</dd>}
          </div>
        ))}
      </dl>
      <p class="note">最初の数字はライフワークと進化のライン、2番目の数字は輝きと目的のラインです。「35.3」のような「鍵.ライン」の表記とは別のものです。</p>
      {guide?.body && (
        <details class="item-more lines-guide">
          <summary>{guide.title ?? "ラインについて"}を読む</summary>
          <MiniMarkdown text={guide.body} />
          {(guide.sections ?? []).map((s, i) => (
            <section key={i}>
              <h3>{s.heading}</h3>
              <MiniMarkdown text={s.body} />
              {/* 解説データの1つ目の節が6つのライン、2つ目の節が12種類の組み合わせ */}
              {i === 0 && (
                <div class="table-scroll">
                  <table>
                    <thead><tr><th scope="col">ライン</th><th scope="col">基本的な性質</th><th scope="col">心の闇と成長の方向</th></tr></thead>
                    <tbody>
                      {LINES.filter((n) => line(n)).map((n) => (
                        <tr key={n} class={mine(n) ? "is-mine" : undefined}>
                          <td>{n}: {line(n)!.title}{mine(n) && <span class="mine-tag">あなた({mine(n)})</span>}</td><td>{line(n)!.summary}</td><td>{line(n)!.body}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {i === 1 && (
                <div class="table-scroll">
                  <table>
                    <thead><tr><th scope="col">組み合わせ</th><th scope="col">特徴・人生のテーマ</th></tr></thead>
                    <tbody>
                      {LINE_PAIRS.filter((p) => content.get(pairKey(p))).map((p) => (
                        <tr key={p} class={p === pair ? "is-mine" : undefined}>
                          <td>{p} {content.get(pairKey(p))!.title}{p === pair && <span class="mine-tag">あなた</span>}</td><td>{content.get(pairKey(p))!.body}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ))}
        </details>
      )}
    </section>
  );
}
