// SPDX-License-Identifier: AGPL-3.0-or-later
// 総合的な読み解きの共通部分。各体系の文章は、この形(見出しと枠)にそろえる。
import type { ContentMap } from "./content";
import { sentences } from "./readingLevel";

export interface SynthesisBlock {
  /** plain: 文だけ / box: 枠 / strong: 強調する枠 / questions: 番号つきの問い */
  kind: "plain" | "box" | "strong" | "questions";
  /** 同じ値が続く枠は横に並べる */
  row?: string;
  label?: string;
  catch?: string;
  lines: readonly string[];
}
export interface SynthesisSection { heading: string; blocks: readonly SynthesisBlock[] }

type Maybe = string | false | null | undefined | 0;

/** 空の文を除き、長い文章は一文ずつに分ける */
export const L = (...parts: Maybe[]): string[] => parts.flatMap((p) => (p ? sentences(p) : []));

export const quote = (text: string): string => `「${text}」`;

/** 解説の中の短い句。解説がなければ空文字 */
export const phraseOf = (content: ContentMap, key: string, name: string): string => content.get(key)?.phrases?.[name]?.text ?? "";

/** 中身のある枠だけを残し、枠が1つもない見出しは作らない */
export function sectionList(): { sections: SynthesisSection[]; add: (heading: string, blocks: readonly (SynthesisBlock | null | false | undefined | "")[]) => void } {
  const sections: SynthesisSection[] = [];
  return {
    sections,
    add(heading, blocks) {
      const list = blocks.filter((b): b is SynthesisBlock => !!b && (b.lines.length > 0 || !!b.catch));
      if (list.length) sections.push({ heading, blocks: list });
    },
  };
}

/** 西洋占星術のハウスの場面。「〜の中で」に続く形 */
export const HOUSE_SCENE: Readonly<Record<number, string>> = {
  1: "自分を前に出す場面", 2: "お金や価値観に関わる場面", 3: "学びや身近な人との会話", 4: "家庭や心の拠りどころ",
  5: "創作や自己表現", 6: "毎日の仕事や習慣", 7: "パートナーとの一対一の関係", 8: "人と深く分かち合う場面",
  9: "学問や旅や理想の探求", 10: "社会での役割や仕事", 11: "仲間との活動", 12: "一人で内面に向かう時間",
};

export function synthesisText(sections: readonly SynthesisSection[]): string {
  return sections.map((s) => [
    `◇ ${s.heading}`,
    ...s.blocks.flatMap((b) => [
      ...(b.label || b.catch ? [[b.label ? `【${b.label}】` : "", b.catch ?? ""].join("")] : []),
      ...(b.kind === "questions" ? b.lines.map((x, i) => `${i + 1}. ${x}`) : b.lines),
    ]),
  ].join("\n")).join("\n\n");
}
