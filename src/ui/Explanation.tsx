// SPDX-License-Identifier: AGPL-3.0-or-later
// 結果の一覧やチャートの選択で、その場に解説の本文を出す。詳しい内容は項目のページで読む。
import type { ResultItem } from "../core/types";
import type { ContentMap } from "./content";
import { itemReading } from "./itemReading";
import { contentHeading } from "./labels";
import { Lines } from "./Lines";
import { levelText, useLevel } from "./readingLevel";

export function Explanation({ keys, content, item }: { keys: readonly string[]; content: ContentMap; item?: ResultItem }) {
  const level = useLevel();
  // 西洋・インド占星術は、星座とハウスの組み合わせを1つの文にして先に出す。用語ごとの説明は詳しい人にだけ続ける
  const own = item ? itemReading(item, content, level) : [];
  if (own.length && level !== "expert") return <div class="explanation"><Lines text={own} /></div>;
  const records = keys.map((k) => [k, content.get(k)] as const).filter(([, r]) => r?.body);
  if (!records.length) return <p class="pending">解説準備中</p>;
  return (
    <div class="explanation">
      {own.length > 0 && <Lines text={own} />}
      {records.map(([k, r]) => {
        const short = levelText(r, level);
        return (
        <section key={k}>
          <h4>{r!.title ?? contentHeading(k)}</h4>
          {r!.review === "draft" && <p class="draft-tag">確認中の下書き</p>}
          {!short && r!.summary && <p class="summary-line">{r!.summary}</p>}
          {short ? <Lines text={short} /> : r!.body!.split(/\n{2,}/).map((p, i) => k.startsWith("gk.") ? <p key={i}>{p}</p> : <Lines key={i} text={p} />)}
        </section>
        );
      })}
    </div>
  );
}

/** 解説がある項目かどうか */
export const hasExplanation = (keys: readonly string[], content: ContentMap): boolean => keys.some((k) => !!content.get(k)?.body);
