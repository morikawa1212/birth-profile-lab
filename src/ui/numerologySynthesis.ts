// SPDX-License-Identifier: AGPL-3.0-or-later
// 数秘術の総合的な読み解き。ライフパス(人生のテーマ)と誕生数(得意なこと)を組み合わせて読む。
import type { NumerologyData } from "../modules/numerology/index";
import type { ContentMap } from "./content";
import type { Level } from "./readingLevel";
import { L, phraseOf, quote as q, sectionList, type SynthesisSection } from "./synthesisParts";

const MASTER_ROOT: Readonly<Record<number, number>> = { 11: 2, 22: 4, 33: 6 };
const GROUPS = [
  { numbers: [1, 5, 7], name: "考えて切り開く数" },
  { numbers: [2, 4, 8], name: "形にして支える数" },
  { numbers: [3, 6, 9], name: "表現して分かち合う数" },
] as const;
const root = (n: number): number => MASTER_ROOT[n] ?? n;
const groupOf = (n: number) => GROUPS.find((g) => (g.numbers as readonly number[]).includes(root(n)))!;

export function buildNumerologySynthesis(d: NumerologyData, content: ContentMap, level: Level): SynthesisSection[] {
  const easy = level === "easy";
  const expert = level === "expert";
  const lp = (name: "theme" | "gift" | "trap" | "grow" | "step"): string => phraseOf(content, `num.life_path.${d.lifePath}`, name);
  const talent = phraseOf(content, `num.birthday.${d.birthday}`, "talent");
  const { sections, add } = sectionList();
  const same = d.lifePath === d.birthday;

  add("あなたの人生のテーマ", [
    { kind: "plain", lines: L("数秘術は、生年月日の数字から人生のテーマを読みます。", easy ? "見るのは2つの数だけです。" : "生年月日をすべて足した数がライフパス、生まれた日を足した数が誕生数です。") },
    lp("theme") && { kind: "strong", row: "numbers", label: `人生のテーマ（ライフパス ${d.lifePath}）`, catch: `${lp("theme")}こと`, lines: L("一生を通して何度も出会うテーマです。", !easy && d.lifePath in MASTER_ROOT && `${d.lifePath}はマスターナンバーと呼ばれる特別な数です。${MASTER_ROOT[d.lifePath]}の性質も持っています。`) },
    talent && { kind: "box", row: "numbers", label: `得意なこと（誕生数 ${d.birthday}）`, catch: talent, lines: L("テーマへ向かうときに使える道具です。", !easy && !same && d.birthday in MASTER_ROOT && `${d.birthday}もマスターナンバーです。${MASTER_ROOT[d.birthday]}の性質も持っています。`) },
    lp("theme") && talent && {
      kind: "plain",
      lines: L(`あなたは${q(talent)}を使って、${q(`${lp("theme")}こと`)}を学んでいきます。`, same && `二つの数がどちらも${d.lifePath}です。得意なことと人生のテーマが、まっすぐつながっています。`),
    },
  ]);

  add("強みと、つまずきやすいところ", [
    lp("gift") && { kind: "box", row: "power", label: "あなたの強み", catch: lp("gift"), lines: L("自分では当たり前すぎて気づきにくい力です。") },
    lp("trap") && { kind: "box", row: "power", label: "つまずきやすいところ", lines: L(lp("trap"), "強みが強く出すぎたときのサインです。") },
    lp("grow") && { kind: "strong", label: "力の伸ばし方", lines: L(lp("grow")) },
  ]);

  if (!easy) {
    const a = groupOf(d.lifePath);
    const b = groupOf(d.birthday);
    add("二つの数の関係", [
      {
        kind: "plain",
        lines: L(
          "数は性質によって3つの仲間に分かれます。",
          same ? `ライフパスも誕生数も${d.lifePath}です。一つの性質がはっきり表れます。`
            : a === b ? `ライフパス${d.lifePath}と誕生数${d.birthday}は、同じ「${a.name}」です。得意なことが、そのままテーマの助けになります。`
              : `ライフパス${d.lifePath}は「${a.name}」、誕生数${d.birthday}は「${b.name}」です。違う性質を合わせると、できることの幅が広がります。`,
        ),
      },
      expert && {
        kind: "box", label: "数の道筋",
        lines: L(
          d.sumTrace.length > 1 ? `ライフパスは、${d.sumTrace.join(" → ")}と足していった数です。` : `生年月日の数字をすべて足すと${d.lifePath}になります。`,
          d.sumTrace.length > 1 && `途中に出る${d.sumTrace.slice(0, -1).join("と")}の数字も、テーマへ向かう道のりの色合いを示します。`,
          d.birthdayTrace.length > 1 && `誕生数は、${d.birthdayTrace.join(" → ")}と足していった数です。`,
          "年・月・日を別々に足してから合わせる方式では、マスターナンバーの出方が変わることがあります。",
        ),
      },
    ]);
  }

  add("自分に問いかける三つの問い", [
    lp("theme") && {
      kind: "questions",
      lines: [`${q(`${lp("theme")}こと`)}を、これまでどこで経験してきましたか。`, talent ? `${q(talent)}が人の役に立ったのは、どんなときですか。` : "人の役に立てたのは、どんなときですか。", "これから1年、その力をどこで使いたいですか。"],
    },
    lp("step") && { kind: "box", label: "迷ったら、今日できること", lines: [`${lp("step")}。`] },
  ]);
  return sections;
}
