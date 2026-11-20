// SPDX-License-Identifier: AGPL-3.0-or-later
// はじめての方へ、読む順番を案内する。最初は変容活性化の道の4つだけを示し、残りの2つの道は次の段階として並べる。
// 3つの道の順番は Gene Keys 公式のコース(ゴールデンパス)の並びに沿う。
import type { ModuleResult } from "../../core/types";
import type { GeneKeysData } from "../../modules/gene_keys/index";
import type { ContentMap } from "../content";
import { GK_PATHS, lineName, SPHERE_SHORT } from "../geneKeysLines";

const firstParagraph = (body: string | null | undefined): string | undefined => body?.split(/\n{2,}/)[0] || undefined;
const NEXT_LABEL: Readonly<Record<string, string>> = { venus: "次に", pearl: "その次に" };

export function ReadingOrder({ module: m, content }: { module: ModuleResult; content: ContentMap }) {
  const d = m.data as GeneKeysData;
  const label = (sphere: string, item: string) => SPHERE_SHORT[sphere] ?? m.items.find((i) => i.id === item)?.label ?? sphere;
  const [first, ...rest] = GK_PATHS.map((p) => ({ ...p, spheres: p.spheres.filter(([, item]) => d.spheres[item]) }));
  if (!first?.spheres.length) return null;
  return (
    <section class="card reading-order" aria-labelledby="reading-order-title">
      <h2 id="reading-order-title">はじめての方へ: 読む順番</h2>
      <p>情報が多いので、まずは<span class="gk-key gk-key-activation">{first.label}</span>の4つを、次の順番で1つずつ読むことをおすすめします。最初はこの4つだけで十分です。急がずに、日常の中でゆっくり観照してみてください。</p>
      <ol class="reading-steps">
        {first.spheres.map(([s, item]) => {
          const sub = [firstParagraph(content.get(`gk.spherelines.sphere.${s}`)?.body), lineName(content.get(`gk.sphere.${s}.line.${d.spheres[item]!.line}`)?.title)].filter(Boolean);
          return (
            <li key={s}>
              <a href={`#gene_keys/${item}`}>{label(s, item)} <strong>{d.spheres[item]!.value}</strong></a>
              {sub.length > 0 && <small>{sub.join(" ／ ")}</small>}
            </li>
          );
        })}
      </ol>
      <ul class="reading-next">
        {rest.filter((p) => p.spheres.length).map((p) => (
          <li key={p.id}>
            <span class="reading-next-label">{NEXT_LABEL[p.id] ?? "次に"}: <span class={`gk-key gk-key-${p.id}`}>{p.label}</span></span>
            {firstParagraph(content.get(`gk.spherelines.path.${p.id}`)?.body) && <small>{firstParagraph(content.get(`gk.spherelines.path.${p.id}`)?.body)}</small>}
            <span class="reading-chain">
              {p.spheres.map(([s, item], i) => <span key={s}>{i > 0 && " → "}<a href={`#gene_keys/${item}`}>{label(s, item)}</a></span>)}
            </span>
          </li>
        ))}
      </ul>
      <p class="note">3つの道の順番は、Gene Keys 公式のコース(ゴールデンパス)の並びに沿っています。チャートのスフィアを押しても、同じ解説を読めます。下の一覧やラインの説明は、必要になったときに開いてください。</p>
    </section>
  );
}
