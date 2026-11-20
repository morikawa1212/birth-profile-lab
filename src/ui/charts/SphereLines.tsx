// SPDX-License-Identifier: AGPL-3.0-or-later
// スフィアごとのライン。同じラインでもスフィアによって読み方が変わるため、自分のラインと、6つのラインの一覧を道ごとに示す。
// 呼び名と説明は解説データ(gk.sphere.*.line.*、gk.spherelines.*)から引く。解説がないときは何も表示しない。
import type { ModuleResult } from "../../core/types";
import type { GeneKeysData } from "../../modules/gene_keys/index";
import type { ContentMap } from "../content";
import { ExtLink } from "../ExtLink";
import { GK_PATHS as PATHS, lineName, SPHERE_SHORT as SHORT } from "../geneKeysLines";
import { MiniMarkdown } from "../MiniMarkdown";

const LINES = [1, 2, 3, 4, 5, 6] as const;
export function SphereLines({ module: m, content }: { module: ModuleResult; content: ContentMap }) {
  const d = m.data as GeneKeysData;
  const name = (sphere: string, n: number) => lineName(content.get(`gk.sphere.${sphere}.line.${n}`)?.title);
  const label = (sphere: string, item: string) => content.get(`gk.spherelines.sphere.${sphere}`)?.title ?? m.items.find((i) => i.id === item)?.label ?? sphere;
  const paths = PATHS.map((p) => ({ ...p, spheres: p.spheres.filter(([s, item]) => d.spheres[item] && LINES.some((n) => name(s, n))) })).filter((p) => p.spheres.length);
  if (!paths.length) return null;
  const guide = content.get("gk.spherelines.guide");
  return (
    <details class="card sphere-lines">
      <summary>{guide?.title ?? "スフィアごとのライン"}(あなたの配置での読み方)</summary>
      <p class="note">同じラインでも、スフィアによって読み方が変わります。あなたの配置では、次のようになります。スフィアの名前を押すと、詳しい解説のページが開きます。</p>
      {paths.map((p) => (
        <div key={p.id} class="table-scroll lines-table">
          <table>
            <caption class={`gk-key gk-key-${p.id}`}>{p.label}</caption>
            <thead><tr><th scope="col">スフィア</th><th scope="col">鍵.ライン</th><th scope="col">このスフィアでのライン</th></tr></thead>
            <tbody>
              {p.spheres.map(([s, item]) => (
                <tr key={s}>
                  <th scope="row"><a href={`#gene_keys/${item}`}>{SHORT[s] ?? m.items.find((i) => i.id === item)?.label ?? s}</a></th>
                  <td class="num">{d.spheres[item]!.value}</td>
                  <td>{name(s, d.spheres[item]!.line) ?? "解説準備中"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      <details class="item-more lines-guide">
        <summary>すべてのスフィアの6つのラインを読む</summary>
        {guide?.body && <MiniMarkdown text={guide.body} />}
        {paths.map((p) => (
          <section key={p.id}>
            <h3 class={`gk-key gk-key-${p.id}`}>{p.label}</h3>
            {content.get(`gk.spherelines.path.${p.id}`)?.body && <MiniMarkdown text={content.get(`gk.spherelines.path.${p.id}`)!.body!} />}
            {p.spheres.map(([s, item]) => (
              <div key={s} class="sphere-block">
                <h4>{label(s, item)} <span class="num">{d.spheres[item]!.value}</span></h4>
                {content.get(`gk.spherelines.sphere.${s}`)?.body && <MiniMarkdown text={content.get(`gk.spherelines.sphere.${s}`)!.body!} />}
                <ol class="line-list">
                  {LINES.filter((n) => name(s, n)).map((n) => (
                    <li key={n} value={n} class={n === d.spheres[item]!.line ? "is-mine" : undefined}>
                      <span class="line-no">{n}</span>{name(s, n)}{n === d.spheres[item]!.line && <span class="mine-tag">あなた</span>}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </section>
        ))}
        {guide?.sources.length ? (
          <>
            <h3>原典・書籍で読む</h3>
            <ul>{guide.sources.map((x, i) => <li key={i}>{x.url ? <ExtLink href={x.url}>{x.title}</ExtLink> : x.title}{x.author ? ` ${x.author}` : ""}{x.page ? ` ${x.page}` : ""}</li>)}</ul>
          </>
        ) : null}
      </details>
    </details>
  );
}
