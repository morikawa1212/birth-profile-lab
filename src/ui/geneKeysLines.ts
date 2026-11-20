// SPDX-License-Identifier: AGPL-3.0-or-later
// 遺伝子易経のラインを、画面とコピー用の文章の両方で同じように読むための関数。
import type { ResultItem } from "../core/types";
import type { GeneKeysData } from "../modules/gene_keys/index";
import type { ContentMap } from "./content";

/** 太陽の88度の差から生じる12種類。前が意識的な性質、後ろが無意識的な性質 */
export const LINE_PAIRS = ["1/3", "1/4", "2/4", "2/5", "3/5", "3/6", "4/6", "4/1", "5/1", "5/2", "6/2", "6/3"] as const;

/** 活性化の道のラインの組み合わせ。太陽と地球は正反対にあるため、ライフワークと進化、輝きと目的はそれぞれ同じラインになる */
export function activationLines(d: GeneKeysData): { conscious: number; unconscious: number; pair: string } | null {
  const conscious = d.spheres.lifes_work?.line, unconscious = d.spheres.radiance?.line;
  return conscious && unconscious ? { conscious, unconscious, pair: `${conscious}/${unconscious}` } : null;
}

/** 「ライフワーク 第3ライン: 変革者」のような見出しから、ラインの名前だけを取り出す */
export const lineName = (title: string | undefined): string | undefined => title?.split(": ").slice(1).join(": ") || undefined;

const SPHERE_LINE = /^gk\.sphere\.([a-z_]+)\.line\.(\d)$/;
/** もう一方の道での読み方の呼び名 */
const OTHER_VIEW: Readonly<Record<string, string>> = { brand: "パールの道ではブランド", purpose_venus: "ヴィーナスの道では人間関係から見た目的" };

/** コピー用の1行に添える、そのスフィアでのラインの名前。解説がなければ空 */
export function sphereLineNote(item: ResultItem, content: ContentMap): string {
  const notes: string[] = [];
  for (const key of item.contentKeys) {
    const m = SPHERE_LINE.exec(key);
    const name = m && lineName(content.get(key)?.title);
    if (!m || !name) continue;
    notes.push(OTHER_VIEW[m[1]!] ? `${OTHER_VIEW[m[1]!]}「${name}」` : `第${m[2]}ライン「${name}」`);
  }
  return notes.join("、");
}

/** コピー用の、活性化の道のラインの説明。brief では組み合わせの1行だけにする */
export function activationLinesText(d: GeneKeysData, content: ContentMap, brief = false): string[] {
  const l = activationLines(d);
  if (!l) return [];
  const pair = content.get(`gk.profile.pair.${l.conscious}_${l.unconscious}`);
  const lines = ["[活性化の道のライン]", `組み合わせ: ${l.pair}${pair?.title ? `(${pair.title})` : ""}${pair?.body ? ` ${pair.body}` : ""}`];
  if (brief) return lines;
  for (const [role, n] of [["意識的な性質(ライフワーク・進化)", l.conscious], ["無意識的・身体的な性質(輝き・目的)", l.unconscious]] as const) {
    const r = content.get(`gk.profile.line.${n}`);
    lines.push(`${role}: 第${n}ライン${r?.title ? ` ${r.title}` : ""}${r?.summary || r?.body ? `(${[r.summary, r.body].filter(Boolean).join("。")})` : ""}`);
  }
  return lines;
}

/** 3つの道と、その中のスフィアを読む順番。[解説のID, 計算結果の項目ID]。ブランドはライフワーク、ヴィーナスの道の目的は目的と同じ配置を、別の道の視点で読む */
export const GK_PATHS: readonly { id: string; label: string; spheres: readonly (readonly [string, string])[] }[] = [
  { id: "activation", label: "変容活性化の道", spheres: [["lifes_work", "lifes_work"], ["evolution", "evolution"], ["radiance", "radiance"], ["purpose", "purpose"]] },
  { id: "venus", label: "ヴィーナスの道", spheres: [["purpose_venus", "purpose"], ["attraction", "attraction"], ["iq", "iq"], ["eq", "eq"], ["sq", "sq"], ["core", "core"]] },
  { id: "pearl", label: "パールの道", spheres: [["vocation", "vocation"], ["culture", "culture"], ["brand", "lifes_work"], ["pearl", "pearl"]] },
];

/** 表や案内で使う短い呼び名。別の道の視点で読むスフィアには元のスフィアを、コアには「聖なる傷」を添える */
export const SPHERE_SHORT: Readonly<Record<string, string>> = { purpose_venus: "目的(人間関係)", core: "コア(聖なる傷)", brand: "ブランド(ライフワーク)" };
