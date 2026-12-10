// SPDX-License-Identifier: AGPL-3.0-or-later
// 大きな文字が言葉の途中で折れないように、文節の切れ目だけで改行させる。

/** 文節のおおよその切れ目。ひらがなから漢字・カタカナ・かぎ括弧へ変わるところと、読点のあとで切る */
export function phraseBreaks(text: string): string[] {
  const out: string[] = [];
  let start = 0;
  for (let i = 1; i < text.length; i++) {
    const prev = text[i - 1]!, next = text[i]!;
    const edge = prev === "、" || (/[ぁ-ん」]/.test(prev) && /[一-龥ァ-ヴ「]/.test(next));
    // ひらがなが続くところは、決まった言い回しの切れ目だけで切る
    const before = text.slice(0, i), after = text.slice(i);
    const turn = /(たら|ながら)$/.test(before) || (/なく$/.test(before) && after.startsWith("なり")) || (/て$/.test(before) && after.startsWith("みる"));
    // 「取り持つ」「やり抜く」のような組み合わせと、最後の1文字だけが次の行に残る形は切らない
    if (!turn && (!edge || (/[りきちみびぎ]/.test(prev) && prev !== "、") || text.length - i < 2)) continue;
    out.push(text.slice(start, i));
    start = i;
  }
  out.push(text.slice(start));
  return out;
}

export function Words({ text }: { text: string }) {
  return <>{phraseBreaks(text).map((p, i) => <>{i > 0 && <wbr />}{p}</>)}</>;
}
