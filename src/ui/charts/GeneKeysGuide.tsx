// SPDX-License-Identifier: AGPL-3.0-or-later
// はじめての方へ、遺伝子易経の見方を説明する: チャートの見方、心の闇・天の才・天の光、3つの道とそのスフィア。
// 文章は解説データ(gk.intro.*)から引く。解説データがないときは何も出さない。
import type { ComponentChildren } from "preact";
import type { ContentMap, ContentRecord } from "../content";
import { GK_PATHS, SPHERE_SHORT } from "../geneKeysLines";
import { SPHERE } from "../labels";

/** 別の道の視点で読むスフィアは、元のスフィアとの関係を説明する */
const SAME_AS: Readonly<Record<string, string>> = {
  purpose_venus: "目的と同じ配置を、人間関係の視点で読みます。",
  brand: "ライフワークと同じ配置を、価値の伝え方の視点で読みます。",
};

const paragraphs = (body: string | null | undefined) => (body ?? "").split(/\n{2,}/).filter(Boolean).map((p, i) => <p key={i}>{p}</p>);
const firstSentence = (body: string | null | undefined): string | undefined => body?.split(/\n{2,}/)[0]?.match(/^.*?。/)?.[0];

export function GeneKeysGuide({ content, report = false }: { content: ContentMap; report?: boolean }) {
  const chart = content.get("gk.intro.chart"), stages = content.get("gk.intro.stages"), paths = content.get("gk.intro.paths");
  if (!chart?.body && !stages?.body && !paths?.body) return null;
  const parts: [string, ContentRecord | undefined, ComponentChildren][] = [
    ["chart", chart, paragraphs(chart?.body)],
    ["stages", stages, <>{paragraphs(stages?.body)}<dl class="gk-guide-list">{stages?.sections?.map((s) => <><dt>{s.heading}</dt><dd>{s.body}</dd></>)}</dl></>],
    ["paths", paths, <>{paragraphs(paths?.body)}{GK_PATHS.map((p) => {
      const r = content.get(`gk.intro.path.${p.id}`);
      return (
        <div key={p.id} class="gk-guide-path">
          <h4><span class={`gk-key gk-key-${p.id}`}>{r?.title ?? p.label}</span></h4>
          {r?.body && <p>{r.body}</p>}
          <dl class="gk-guide-list">
            {p.spheres.map(([s]) => {
              const text = SAME_AS[s] ?? firstSentence(content.get(`gk.sphere.${s}`)?.body);
              return text ? <><dt>{SPHERE_SHORT[s] ?? SPHERE[s] ?? s}</dt><dd>{text}</dd></> : null;
            })}
          </dl>
        </div>
      );
    })}</>],
  ];
  const shown = parts.filter(([, r]) => r?.body);
  if (report) {
    return (
      <section class="report-section gk-guide">
        <h2>遺伝子易経の見方</h2>
        {shown.map(([id, r, body]) => <div key={id} class="gk-guide-part"><h3>{r!.title}</h3>{body}</div>)}
      </section>
    );
  }
  return (
    <section class="card gk-guide" aria-labelledby="gk-guide-title">
      <h2 id="gk-guide-title">遺伝子易経の見方</h2>
      <p class="note">はじめての方は、まずこの3つを読むと、チャートと解説がわかりやすくなります。</p>
      {shown.map(([id, r, body]) => (
        <details key={id} class="gk-guide-part">
          <summary>{r!.title}</summary>
          {body}
        </details>
      ))}
    </section>
  );
}
