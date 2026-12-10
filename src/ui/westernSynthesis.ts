// SPDX-License-Identifier: AGPL-3.0-or-later
// 西洋占星術の総合的な読み解き。太陽・月・ASC を中心に、性格と力の使い方を読む。
import { PLANET_LABELS } from "../core/bodies";
import { formatDegree, type ZodiacPosition } from "../core/zodiac";
import { PLANETS, type WesternData, type WesternPlanet } from "../modules/western/index";
import type { ContentMap } from "./content";
import type { Level } from "./readingLevel";
import { HOUSE_SCENE, L, phraseOf, quote as q, sectionList, type SynthesisSection } from "./synthesisParts";

const ELEMENT = ["火", "地", "風", "水"] as const;
const ELEMENT_TEXT = ["情熱と勢い", "現実の手ごたえ", "考えと会話", "気持ちとつながり"] as const;
const MODE = ["活動宮", "不動宮", "柔軟宮"] as const;
const MODE_TEXT = ["新しく始めること", "粘り強く続けること", "状況に合わせること"] as const;
/** 現代の支配星(牡羊座から順) */
const RULER = ["mars", "venus", "mercury", "moon", "sun", "mercury", "venus", "pluto", "jupiter", "saturn", "uranus", "neptune"] as const;
const PERSONAL = new Set(["sun", "moon", "mercury", "venus", "mars"]);
const ASPECT_NAME: Readonly<Record<string, string>> = { conjunction: "合（0度）", sextile: "六分（60度）", square: "矩（90度）", trine: "三分（120度）", opposition: "衝（180度）" };
export const ASPECT_READ: Readonly<Record<string, string>> = {
  conjunction: "は一つになって強く働きます。", sextile: "は意識して使うほど助け合います。", square: "はぶつかり合いながらあなたを前へ進めます。",
  trine: "は自然に助け合います。", opposition: "は引っ張り合いながら釣り合いを探します。",
};

/** 二つの星座の相性。0: 同じ / 1: 仲間 / 2: 正反対 / 3: 張り合う / 4: 違う */
const relation = (a: ZodiacPosition, b: ZodiacPosition): 0 | 1 | 2 | 3 | 4 => {
  const diff = (a.signIndex - b.signIndex + 12) % 12;
  return diff === 0 ? 0 : diff === 6 ? 2 : diff % 2 === 0 ? 1 : diff % 3 === 0 ? 3 : 4;
};

export function buildWesternSynthesis(d: WesternData, content: ContentMap, level: Level): SynthesisSection[] {
  const easy = level === "easy";
  const expert = level === "expert";
  const sign = (p: ZodiacPosition | undefined | null, name: string): string => (p ? phraseOf(content, `west.sign.${p.signId}`, name) : "");
  const theme = (id: string): string => phraseOf(content, `west.planet.${id}`, "theme");
  const planet = (id: string): WesternPlanet => d.planets[id]!;
  const place = (p: ZodiacPosition & { house?: number }): string =>
    easy ? p.sign : `${p.sign}${expert ? ` ${formatDegree(p.degreeInSign)}` : ""}${p.house ? ` 第${p.house}ハウス` : ""}`;
  const scene = (p: WesternPlanet): string => (p.house ? HOUSE_SCENE[p.house]! : "");
  const { sections, add } = sectionList();

  const sun = planet("sun");
  const moon = planet("moon");
  const asc = d.ascendant;
  const sunText = sign(sun, "sun");
  const moonText = sign(moon, "moon");
  const ascText = sign(asc, "asc");

  // ---- 1. 太陽・月・ASC ----
  const sunMoon = relation(sun, moon);
  add("あなたはどんな人か", [
    {
      kind: "plain",
      lines: L(
        "西洋占星術は「私はどんな人か」を教えてくれます。",
        easy ? "まず見るのは、太陽・月・ASC（アセンダント）の3つです。" : "太陽は生き方の中心、月は心の動き、ASCは人から見た印象を表します。",
        easy && "ASCは、生まれた瞬間に東の空から昇ってきた星座です。",
      ),
    },
    asc
      ? ascText && { kind: "box", row: "core", label: `人から見た印象（ASC ${place(asc)}）`, catch: ascText, lines: L(easy ? "初めて会う人の目に映るあなたです。" : `ASCの${asc.sign}は、初めて会う人に見せる顔を表します。`) }
      : { kind: "box", row: "core", label: "人から見た印象（ASC）", catch: "まだ分かりません", lines: ["ASCを知るには、生まれた場所が必要です。"] },
    sunText && { kind: "strong", row: "core", label: `生き方の中心（太陽 ${place(sun)}）`, catch: sunText, lines: L(easy ? "「自分らしい」と感じるときの姿です。" : `太陽の${sun.sign}は、生き方の軸を表します。`, !easy && scene(sun) && `その力は、${scene(sun)}の中で輝きます。`) },
    moonText && { kind: "box", row: "core", label: `ほっとするとき（月 ${place(moon)}）`, catch: moonText, lines: L(easy ? "疲れたら、この時間をつくると元気が戻ります。" : `月の${moon.sign}は、心が求めるものを表します。`, !easy && scene(moon) && `心が動きやすいのは、${scene(moon)}の中です。`) },
    sunText && moonText && {
      kind: "plain",
      lines: L(
        asc && asc.signId === sun.signId && "見た目の印象と中身が同じ星座です。裏表のない人に見えます。",
        sunMoon === 0 && "太陽と月が同じ星座です。やりたいことと心の求めるものが、ぴったり重なっています。",
        sunMoon === 1 && `太陽の${sun.sign}と月の${moon.sign}は、仲のよい星座です。やりたいことと心の求めるものが、助け合います。`,
        sunMoon === 2 && `太陽の${sun.sign}と月の${moon.sign}は、正反対の星座です。二つの気持ちの間で揺れる分だけ、広い見方が育ちます。`,
        sunMoon === 3 && `太陽の${sun.sign}と月の${moon.sign}は、張り合う星座です。やりたいことと心の求めるものを、交互に満たすと楽になります。`,
        sunMoon === 4 && `太陽の${sun.sign}と月の${moon.sign}は、性質の違う星座です。仕事の顔とくつろぐ顔を分けると楽になります。`,
      ),
    },
  ]);

  // ---- 2. 考え方・愛し方・動き方 ----
  add("考え方・愛し方・動き方", ([["mercury", "考え方と話し方", "考えが冴えるのは"], ["venus", "愛し方", "愛情を感じやすいのは"], ["mars", "動き方", "やる気が出るのは"]] as const).map(([id, label, when]) => {
    const p = planet(id);
    const text = sign(p, id);
    return text && {
      kind: "box" as const, row: "style", label: `${label}（${PLANET_LABELS[id]} ${place(p)}）`, catch: text,
      lines: L(scene(p) && `${when}、${scene(p)}の中です。`, !easy && p.retrograde && `${PLANET_LABELS[id]}は逆行しています。外に出す前に、内側でじっくり深める力になります。`),
    };
  }));

  // ---- 3. 強みとつまずき ----
  const jupiter = planet("jupiter");
  const saturn = planet("saturn");
  add("伸びるところと、育てるところ", [
    sign(jupiter, "jupiter") && {
      kind: "box", row: "grow", label: `道が広がるところ（木星 ${place(jupiter)}）`, catch: sign(jupiter, "jupiter"),
      lines: L("楽しみながら取り組むと、助けてくれる人や機会が増えます。", scene(jupiter) && `とくに、${scene(jupiter)}の中で広がります。`),
    },
    sign(saturn, "saturn") && {
      kind: "box", row: "grow", label: `時間をかけて育つところ（土星 ${place(saturn)}）`, catch: sign(saturn, "saturn"),
      lines: L("はじめは苦手に感じやすいところです。", "続けるほど、人に頼られる強みになります。", scene(saturn) && `とくに、${scene(saturn)}の中で鍛えられます。`),
    },
    sign(sun, "trap") && { kind: "plain", lines: L(`力みすぎると、${sign(sun, "trap")}`, sign(moon, "moonReact") && `不安になると、${sign(moon, "moonReact")}`, moonText && "そんなときは、ほっとする時間をつくってください。") },
  ]);

  // ---- 4. 社会での役割 ----
  if (d.mc && sign(d.mc, "mc")) {
    add("社会での役割", [{
      kind: "strong", label: easy ? "あなたに合う役割" : `MC ${place(d.mc)}`, catch: sign(d.mc, "mc"),
      lines: L(
        easy ? "仕事や地域の活動で、まわりから期待されやすい役割です。" : `MCの${d.mc.sign}は、社会で目指す姿を表します。`,
        sign(planet("mars"), "mars") && `${q(sign(planet("mars"), "mars"))}という動き方が、その役割を支えます。`,
      ),
    }]);
  }

  // ---- 5. 星どうしの関係 ----
  const aspects = [...d.aspects].filter((x) => (PERSONAL.has(x.a) || PERSONAL.has(x.b)) && theme(x.a) && theme(x.b)).sort((a, b) => a.orb - b.orb).slice(0, easy ? 1 : expert ? 5 : 3);
  add(easy ? "あなたの中で強く働く組み合わせ" : "星どうしの角度から読む", aspects.map((x) => ({
    kind: "box" as const, label: easy ? `${PLANET_LABELS[x.a]}と${PLANET_LABELS[x.b]}` : `${PLANET_LABELS[x.a]}と${PLANET_LABELS[x.b]}：${ASPECT_NAME[x.aspect]}${expert ? ` オーブ ${formatDegree(x.orb)}` : ""}`,
    lines: L(`${q(theme(x.a))}と${q(theme(x.b))}${ASPECT_READ[x.aspect]}`),
  })));

  // ---- 6. 全体のバランス(詳しい人) ----
  if (expert) {
    const all = PLANETS.map((id) => planet(id));
    const el = ELEMENT.map((_, i) => all.filter((p) => p.signIndex % 4 === i).length);
    const mode = MODE.map((_, i) => all.filter((p) => p.signIndex % 3 === i).length);
    const max = (list: readonly number[]) => Math.max(...list);
    const top = ELEMENT.filter((_, i) => el[i] === max(el));
    const none = ELEMENT.map((e, i) => (el[i] === 0 ? [e, ELEMENT_TEXT[i]!] as const : null)).filter((x): x is readonly ["火" | "地" | "風" | "水", typeof ELEMENT_TEXT[number]] => !!x);
    const topMode = MODE.filter((_, i) => mode[i] === max(mode));
    const ruler = asc ? RULER[asc.signIndex]! : null;
    const retro = PLANETS.filter((id) => planet(id).retrograde).map((id) => PLANET_LABELS[id]!);
    add("チャート全体のバランス", [
      {
        kind: "box", label: "元素と区分",
        lines: L(
          `10の天体は、${ELEMENT.map((e, i) => `${e}に${el[i]}つ`).join("、")}あります。`,
          `多いのは${top.join("と")}です。${top.map((e) => q(ELEMENT_TEXT[ELEMENT.indexOf(e)]!)).join("")}を大切にする傾向があります。`,
          ...none.map(([e, text]) => `${e}の星座には天体がありません。${text}は、意識すると補えます。`),
          `区分では、${MODE.map((m, i) => `${m}に${mode[i]}つ`).join("、")}あります。`,
          `${topMode.join("と")}が多いため、${topMode.map((m) => MODE_TEXT[MODE.indexOf(m)]!).join("と")}が得意です。`,
        ),
      },
      ruler && {
        kind: "box", label: "チャートの支配星",
        lines: L(
          `ASCの${asc!.sign}を受け持つ${PLANET_LABELS[ruler]}が、チャート全体の支配星です。`,
          `${PLANET_LABELS[ruler]}は${place(planet(ruler))}にあります。`,
          scene(planet(ruler)) && `${scene(planet(ruler))}が、人生の大きな舞台になります。`,
        ),
      },
      retro.length > 0 && { kind: "box", label: "逆行している天体", lines: L(`${retro.join("、")}が逆行しています。`, "逆行する天体の力は、外に出す前に内側で深まります。") },
    ]);
  }

  // ---- 7. 三つの問い ----
  add("自分に問いかける三つの問い", [
    sunText && moonText && {
      kind: "questions",
      lines: [`${q(sunText)}だと感じるのは、どんなときですか。`, `${q(moonText)}を、最近いつ味わいましたか。`, sign(saturn, "saturn") ? `${q(sign(saturn, "saturn"))}のために、今できる小さなことは何ですか。` : "その時間を増やすために、何をやめられますか。"],
    },
    sign(sun, "step") && { kind: "box", label: "迷ったら、今日できること", lines: [`${sign(sun, "step")}。`] },
  ]);
  return sections;
}

