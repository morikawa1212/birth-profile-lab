// SPDX-License-Identifier: AGPL-3.0-or-later
// 秘教占星術の総合的な読み解き。配置の組み合わせに応じたルールで文を組み立てる。
// くわしさ(初めての人・少し知っている人・詳しい人)で文章を変える。文は一文ずつ行を分ける。
// 魂やパーソナリティの光線、意識の段階、魂の年齢は判定しない。
import { formatDegree } from "../core/zodiac";
import { BODY_LABELS, CROSS_LABELS, RAY_NAMES, type EsotericBody, type RayNumber } from "../modules/esoteric/data";
import { ASPECT_LABEL, type EsotericBodyInfo, type EsotericData, type TriadPoint } from "../modules/esoteric/index";
import type { ContentMap } from "./content";
import { sentences, type Level } from "./readingLevel";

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

/** ハウスの場面。「〜の中で」に続く形 */
const HOUSE_SCENE: Readonly<Record<number, string>> = {
  1: "自分を前に出す場面", 2: "お金や価値観に関わる場面", 3: "学びや身近な人との会話", 4: "家庭や心の拠りどころ",
  5: "創作や自己表現", 6: "毎日の仕事や習慣", 7: "パートナーとの一対一の関係", 8: "人と深く分かち合う場面",
  9: "学問や旅や理想の探求", 10: "社会での役割や仕事", 11: "仲間との活動", 12: "一人で内面に向かう時間",
};
/** 原典で魂の面からの意味が確かめられたハウスだけ */
const HOUSE_SOUL: Readonly<Record<number, string>> = {
  1: "秘教文献では、第1ハウスを魂が姿を現す場所と読みます。",
  2: "秘教文献では、第2ハウスをエネルギーの使い方を学ぶ場所と読みます。",
};
/** 光線の働きを短く */
const RAY_SHORT: Readonly<Record<RayNumber, string>> = {
  1: "目的をはっきりさせて新しく始める力", 2: "人を包み込み本質を見る力", 3: "考えを形にして状況に合わせる力",
  4: "葛藤の中から調和を生み出す力", 5: "正確に確かめて理解する力", 6: "理想に向かってひたむきに進む力",
  7: "秩序とリズムで理想を形にする力",
};
const CROSS_THEME: Readonly<Record<TriadPoint["cross"], string>> = {
  mutable: "変わり続ける環境の中で経験を積む",
  fixed: "揺るがない意志で魂の方向へ歩き続ける",
  cardinal: "新しい世界へ踏み出す",
};
const ELEMENT = ["火", "地", "風", "水"] as const;
const FRIENDLY = new Set(["conjunction", "sextile", "trine"]);

type SignKey = "tool" | "toolText" | "westSun" | "leave" | "goal" | "goalText" | "act" | "mission" | "westAsc" | "step" | "give" | "luggage" | "luggageText" | "release" | "same" | "manner" | "discipleRay";

/** 空の文を除き、長い文章は一文ずつに分ける */
const L = (...parts: (string | false | null | undefined | 0)[]): string[] => parts.flatMap((p) => (p ? sentences(p) : []));

export function buildSynthesis(d: EsotericData, content: ContentMap, level: Level): SynthesisSection[] {
  const easy = level === "easy";
  const expert = level === "expert";
  const asc = d.points.asc;
  const sun = d.points.sun!;
  const moon = d.points.moon!;

  const phrase = (p: TriadPoint | undefined, key: SignKey): string => (p ? content.get(`eso.sign.${p.position.signId}`)?.phrases?.[key]?.text ?? "" : "");
  const signPhrase = (signId: string, key: SignKey): string => content.get(`eso.sign.${signId}`)?.phrases?.[key]?.text ?? "";
  const power = (b: EsotericBody, key: "everydayPower" | "soulPower"): string => content.get(`eso.planet.${b}`)?.phrases?.[key]?.text ?? "";
  const body = (b: EsotericBody) => BODY_LABELS[b];
  const q = (text: string) => `「${text}」`;

  const place = (p: { position: TriadPoint["position"]; house?: number }, house = true): string =>
    easy ? p.position.sign
      : `${p.position.sign}${expert ? ` ${formatDegree(p.position.degreeInSign)}` : ""}${house && p.house ? ` 第${p.house}ハウス` : ""}`;
  const placeOf = (b: EsotericBodyInfo): string => (b.placement.status === "not_calculated" ? "" : place(b.placement));
  const houseOfBody = (b: EsotericBodyInfo): number | undefined => (b.placement.status === "not_calculated" ? undefined : b.placement.house);

  const sunRuler = d.bodies[sun.rulers.orthodox];
  const link = d.ascRulers.find((x) => x.scheme === "esoteric");
  const ascRuler = link ? d.bodies[link.body] : undefined;

  const sections: SynthesisSection[] = [];
  const add = (heading: string, blocks: readonly (SynthesisBlock | null | false | undefined | "")[]) => {
    const list = blocks.filter((b): b is SynthesisBlock => !!b && (b.lines.length > 0 || !!b.catch));
    if (list.length) sections.push({ heading, blocks: list });
  };

  // ---- 1. 旅の地図 ----
  const tool = phrase(sun, "tool");
  const luggage = phrase(moon, "luggage");
  const goal = phrase(asc, "goal");
  add("あなたの人生を旅にたとえると", [
    {
      kind: "plain",
      lines: L(
        "西洋占星術は「私はどんな人か」を教えてくれます。",
        "秘教占星術は「私は何のために生まれてきたのか」を教えてくれます。",
        easy && "見るのは、月・太陽・ASC（アセンダント）の3つです。",
        easy && "ASCは、生まれた瞬間に東の空から昇ってきた星座です。",
        expert && "『秘教占星学』では、月は過ぎ去ったもの、太陽は今のパーソナリティ、ASCは魂の目的を示します。",
      ),
    },
    { kind: "box", row: "map", label: `背負ってきた荷物（月 ${place(moon)}）`, catch: luggage, lines: L(easy ? "昔は役に立ったけれど、今は重くなっている癖です。" : phrase(moon, "luggageText")) },
    { kind: "box", row: "map", label: `今持っている道具（太陽 ${place(sun)}）`, catch: tool, lines: L(easy ? "もう使い慣れていて、楽に出せる力です。" : phrase(sun, "toolText")) },
    asc
      ? { kind: "strong", row: "map", label: `これから向かう目的地（ASC ${place(asc, false)}）`, catch: goal, lines: L(easy ? "あなたの魂が、今回の人生で目指していることです。" : phrase(asc, "goalText")) }
      : { kind: "strong", row: "map", label: "これから向かう目的地（ASC）", catch: "まだ分かりません", lines: ["ASCを知るには、生まれた場所が必要です。"] },
    tool && {
      kind: "plain",
      lines: asc && goal
        ? L(`あなたは${q(tool)}という道具を持って旅をしています。`, luggage && `途中で下ろしたい荷物は${q(luggage)}です。`, `目的地は${q(goal)}ことです。`)
        : L(`あなたは${q(tool)}という道具を持って旅をしています。`, luggage && `途中で下ろしたい荷物は${q(luggage)}です。`),
    },
  ]);

  // ---- 2. 西洋占星術との読み比べ ----
  const westSun = phrase(sun, "westSun");
  const mission = phrase(asc, "mission");
  add("西洋占星術と秘教占星術で読み比べると", [
    westSun && { kind: "box", row: "compare", label: "西洋占星術で読むと", catch: asc ? `${phrase(asc, "westAsc")}、${westSun}` : westSun, lines: [asc ? `太陽の${sun.position.sign}とASCの${asc.position.sign}から、性格を読みます。` : `太陽の${sun.position.sign}から、性格を読みます。`] },
    asc
      ? mission && { kind: "strong", row: "compare", label: "秘教占星術で読むと", catch: `${mission}に来た人`, lines: [easy || !ascRuler ? `ASCの${asc.position.sign}から、生まれてきた目的を読みます。` : `ASCの${asc.position.sign}と秘教的支配星の${body(ascRuler.body)}から、魂の目的を読みます。`] }
      : westSun && { kind: "box", row: "compare", label: "秘教占星術で読むと", catch: "生まれた場所を入れると読めます", lines: ["秘教占星術では、ASCが主役になるためです。"] },
    asc && mission && { kind: "plain", lines: ["持っている星は同じです。", "変わったのは、星を見る角度です。"] },
  ]);

  // ---- 3. 二枚を重ねる ----
  const r1 = sunRuler.body;
  const r1Power = power(r1, "everydayPower");
  const manner1 = sunRuler.placement.status === "not_calculated" ? "" : signPhrase(sunRuler.placement.position.signId, "manner");
  const h1 = houseOfBody(sunRuler);
  const sheet1: SynthesisBlock = easy
    ? {
        kind: "box", row: "sheets", label: `1枚目：ふだんの自分（太陽 ${sun.position.sign}）`, catch: tool,
        lines: L(phrase(sun, "toolText"), `ふだんのあなたを動かしている星は${body(r1)}です。`, r1Power && `${body(r1)}は、${r1Power}力をくれます。`),
      }
    : {
        kind: "box", row: "sheets", label: "1枚目：太陽と通常の支配星", catch: r1 === "sun" ? `太陽 ${place(sun)}` : `太陽 ${place(sun)} ＋ ${body(r1)} ${placeOf(sunRuler)}`,
        lines: L(
          tool && `太陽の${sun.position.sign}は${q(tool)}を表します。`,
          sun.house && r1 === "sun" && `その力は、${HOUSE_SCENE[sun.house]}の中で出やすくなります。`,
          r1 === "sun" ? `${sun.position.sign}の通常の支配星は、太陽自身です。` : `${sun.position.sign}の通常の支配星は${body(r1)}です。`,
          r1Power && (r1 === "sun" ? `${r1Power}力が、ふだんのあなたを動かしています。` : `${r1Power}力が${manner1 ? `、${manner1}` : ""}働きます。`),
          r1 !== "sun" && h1 && `その力は、${HOUSE_SCENE[h1]}の中で出やすくなります。`,
          expert && `${body(r1)}が伝えるのは第${sunRuler.ray}光線（${RAY_NAMES[sunRuler.ray]}）です。`,
        ),
      };

  let sheet2: SynthesisBlock | null = null;
  const fits: string[] = [];
  const gaps: string[] = [];
  if (asc && ascRuler && link) {
    const r2 = ascRuler.body;
    const r2Power = power(r2, "soulPower");
    const h2 = houseOfBody(ascRuler);
    const manner2 = ascRuler.placement.status === "not_calculated" ? "" : signPhrase(ascRuler.placement.position.signId, "manner");
    const special = r2 === "vulcan"
      ? (easy ? "ヴァルカンは、秘教で語られる惑星です。天文学では確認されていません。" : "ヴァルカンは位置が分からないため、星座とハウスは読みません。")
      : r2 === "moon"
        ? (easy ? "" : "乙女座を治める月は、奥にあるヴァルカンの力を隠しているとされます。荷物としての月とは分けて読みます。")
        : r2 === "earth"
          ? (easy ? "" : "地球は、太陽の正反対の位置に置いて読みます。")
          : "";
    const nearest = expert && r2 !== "vulcan" ? [...ascRuler.aspects].filter((a) => a.other !== r1 && a.other !== r2).sort((a, b) => a.orb - b.orb)[0] : undefined;
    sheet2 = easy
      ? {
          kind: "strong", row: "sheets", label: `2枚目：魂の自分（ASC ${asc.position.sign}）`, catch: goal,
          lines: L(phrase(asc, "goalText"), `あなたの魂を導いている星は${body(r2)}です。`, special, r2Power && `${body(r2)}は、${r2Power}力をくれます。`),
        }
      : {
          kind: "strong", row: "sheets", label: "2枚目：ASCと秘教的支配星", catch: r2 === "vulcan" ? `ASC ${place(asc, false)} ＋ ヴァルカン` : `ASC ${place(asc, false)} ＋ ${body(r2)} ${placeOf(ascRuler)}`,
          lines: L(
            goal && `ASCの${asc.position.sign}は、${q(goal)}という目的を表します。`,
            `${asc.position.sign}の秘教的支配星は${body(r2)}です。`,
            special,
            r2Power && `${r2Power}力が${manner2 ? `、${manner2}` : ""}働きます。`,
            h2 && `その力は、${HOUSE_SCENE[h2]}の中で育ちます。`,
            h2 && HOUSE_SOUL[h2],
            link.toAsc?.aspect && (FRIENDLY.has(link.toAsc.aspect)
              ? `${body(r2)}はASCと${ASPECT_LABEL[link.toAsc.aspect]}の角度にあり、魂の目的が表に出やすい配置です。`
              : `${body(r2)}はASCと${ASPECT_LABEL[link.toAsc.aspect]}の角度にあり、努力するほど魂の目的が表に出てくる配置です。`),
            expert && r1 !== r2 && `${body(r2)}が伝えるのは第${ascRuler.ray}光線（${RAY_NAMES[ascRuler.ray]}）です。`,
            nearest && power(nearest.other as EsotericBody, "everydayPower") && `${body(r2)}は${body(nearest.other as EsotericBody)}と${ASPECT_LABEL[nearest.aspect]}の角度にあります。`,
            nearest && power(nearest.other as EsotericBody, "everydayPower") && `${power(nearest.other as EsotericBody, "everydayPower")}力が、${FRIENDLY.has(nearest.aspect) ? "魂の目的を後押しします。" : "魂の目的を試し、鍛えてくれます。"}`,
          ),
        };

    // 合うところ・ずれるところ
    const s = sun.position.sign;
    const a = asc.position.sign;
    const diff = (sun.position.signIndex - asc.position.signIndex + 12) % 12;
    const el = (p: TriadPoint) => ELEMENT[p.position.signIndex % 4]!;
    if (diff === 0) fits.push(`太陽もASCも${s}にあります。`, "今持っている道具で、そのまま目的地へ向かえます。", "変わるのは使い道です。自分のための力を、人のために使うようになります。");
    else if (diff % 4 === 0) fits.push(`${s}と${a}は、同じ「${el(sun)}」の仲間の星座です。`, "得意なことが、そのまま目的地への追い風になります。");
    else if (diff === 2 || diff === 10) fits.push(`${s}と${a}は、助け合いやすい星座です。`, "得意なことを少し広げるだけで、目的地に近づけます。");
    else if (diff === 6) gaps.push(`${s}と${a}は、正反対の星座です。`, "どちらか一方だけでは前に進めません。", "二つの釣り合いを探すことが、あなたの旅になります。");
    else if (diff % 3 === 0) gaps.push(`${s}と${a}は、進み方が大きく違う星座です。`, "慣れたやり方にこだわると、目的地が遠くなります。");
    else gaps.push(`${s}と${a}は、性質がかなり違う星座です。`, "使い慣れた力を、初めての場面で使うことになります。");
    if (expert && diff !== 0) (diff % 2 === 0 && diff !== 6 ? fits : gaps).push(`元素は${el(sun)}と${el(asc)}、十字は${CROSS_LABELS[sun.cross]}と${CROSS_LABELS[asc.cross]}です。`);

    if (r1 === r2) {
      fits.push(easy ? `1枚目も2枚目も、${body(r1)}が動かしています。` : `太陽の通常の支配星も、ASCの秘教的支配星も${body(r1)}です。`, "同じ力を、ふだんの自分のためにも魂のためにも使えます。");
    } else {
      const between = ascRuler.aspects.find((x) => x.other === r1)?.aspect ?? sunRuler.aspects.find((x) => x.other === r2)?.aspect;
      if (between) {
        const angle = easy ? `${body(r1)}と${body(r2)}は、${FRIENDLY.has(between) ? "仲のよい" : "張り合う"}位置にあります。` : `${body(r1)}と${body(r2)}は${ASPECT_LABEL[between]}の角度にあります。`;
        if (FRIENDLY.has(between)) fits.push(angle, "ふだんの自分と魂が、手を組みやすい配置です。");
        else gaps.push(angle, "ふだんの自分と魂が、引っ張り合いやすい配置です。");
      }
      if (!easy && sunRuler.ray === ascRuler.ray) fits.push(`${body(r1)}と${body(r2)}は、どちらも第${ascRuler.ray}光線を伝えています。`, "根っこにあるエネルギーは同じです。");
      if (!easy && h1 && h1 === h2) fits.push(`${body(r1)}と${body(r2)}は、同じ第${h1}ハウスにあります。`, `${HOUSE_SCENE[h1]}が、二枚の図の交わる場所になります。`);
    }
  }
  const leave = phrase(sun, "leave");
  const act = phrase(asc, "act");
  const same = phrase(sun, "same");
  const sameSign = !!asc && asc.position.signId === sun.position.signId;
  const task = !asc ? "" : sameSign ? same : leave && act ? `${leave}、${act}こと` : "";
  add(easy ? "二枚の地図を重ねると、人生の課題が見えてくる" : "二枚のホロスコープを重ねて読む", [
    {
      kind: "plain",
      lines: asc
        ? L(easy ? "ふだんの自分の地図と、魂の地図を重ねてみます。" : "太陽の図はふだんの自分、ASCの図は魂の目的を表します。", easy ? "合うところは、あなたの強みになります。ずれるところは、今回の人生で取り組む課題になります。" : "二枚を重ねて、合うところとずれるところを見ます。")
        : L("生まれた場所がないため、ここでは1枚目だけを読みます。"),
    },
    sheet1,
    sheet2,
    { kind: "box", row: "fit", label: "合うところ", lines: L(...fits) },
    { kind: "box", row: "fit", label: "ずれるところ", lines: L(...gaps) },
    task && {
      kind: "strong", label: "今回の人生の課題", catch: task,
      lines: L("今までの自分を捨てるのではありません。", tool && `${q(tool)}を、目的地へ向かうために使います。`),
    },
  ]);

  // ---- 4. 荷物の下ろし方 ----
  const moonAsc = !!asc && moon.position.signId === asc.position.signId;
  const moonSun = moon.position.signId === sun.position.signId;
  add("背負ってきた荷物の下ろし方", [
    {
      kind: "plain",
      lines: L(
        easy ? "月は、昔からの癖を表します。" : "秘教占星術の月は、過去から持ち越した癖を表します。",
        easy ? phrase(moon, "luggageText") : moon.house && `月が第${moon.house}ハウスにあるため、${HOUSE_SCENE[moon.house]}の中で癖が出やすくなります。`,
        moonAsc && `あなたの月とASCは、同じ${moon.position.sign}にあります。荷物と目的地が同じ星座です。無意識に出たときは癖になり、自分で選んで使うときは魂の力になります。`,
        moonSun && `あなたの月と太陽は、同じ${moon.position.sign}にあります。得意なことほど、癖になりやすい配置です。`,
        "昔のあなたを守ってくれた癖です。責めなくて大丈夫です。",
        phrase(moon, "release"),
      ),
    },
  ]);

  // ---- 5. 七光線(少し知っている人・詳しい人) ----
  if (!easy) {
    const paths: [string, readonly RayNumber[]][] = [];
    if (asc && ascRuler) paths.push([`ASCの${asc.position.sign}`, asc.signRays], [`秘教的支配星の${body(ascRuler.body)}`, [ascRuler.ray]]);
    paths.push([`太陽の${sun.position.sign}`, sun.signRays], [`通常の支配星の${body(r1)}`, [sunRuler.ray]], [`月の${moon.position.sign}`, moon.signRays]);
    const count = new Map<RayNumber, number>();
    for (const [, list] of paths) for (const r of list) count.set(r, (count.get(r) ?? 0) + 1);
    const max = Math.max(...count.values());
    const lead = ascRuler?.ray ?? sunRuler.ray;
    const top = max >= 2 ? [...count].filter(([, n]) => n === max).map(([r]) => r).sort() : [lead];
    const theme = top.slice(0, 2).map((r) => `第${r}光線は${RAY_SHORT[r]}です。`);
    add("七光線から見えるテーマ", [
      {
        kind: "plain",
        lines: L(
          "光線とは、宇宙から流れてくる7種類のエネルギーのことです。",
          max >= 2 ? `あなたのチャートでくり返し現れるのは${top.slice(0, 2).map((r) => `第${r}光線`).join("と")}です。` : `魂の方向を読む鍵になるのは第${lead}光線です。`,
          ...theme,
          "これはチャートに流れているエネルギーです。あなた自身の魂の光線を決めるものではありません。",
        ),
      },
      expert && { kind: "box", label: "光線の通り道", lines: paths.map(([label, list]) => `${label}：${list.map((r) => `第${r}光線（${RAY_NAMES[r]}）`).join("、")}`) },
      expert && {
        kind: "box", label: "十字から見た道",
        lines: L(
          asc && `ASCの${asc.position.sign}は${CROSS_LABELS[asc.cross]}の星座です。${CROSS_LABELS[asc.cross]}は「${CROSS_THEME[asc.cross]}」ことを表します。`,
          (!asc || sun.cross !== asc.cross) && `太陽の${sun.position.sign}は${CROSS_LABELS[sun.cross]}の星座です。${CROSS_LABELS[sun.cross]}は「${CROSS_THEME[sun.cross]}」ことを表します。`,
          phrase(asc, "discipleRay"),
        ),
      },
    ]);
  }

  // ---- 6. 人の役に立つかたち ----
  const give = phrase(asc ?? sun, "give");
  const h2 = ascRuler ? houseOfBody(ascRuler) : undefined;
  add("人の役に立つかたち", [
    give && {
      kind: "plain",
      lines: L(
        asc ? "魂の目的は、人の役に立つことで形になります。" : "今持っている力は、人の役に立つことで輝きます。",
        `たとえば、${give}ことです。`,
        !easy && h2 && ascRuler && `秘教的支配星の${body(ascRuler.body)}は第${h2}ハウスにあるため、${HOUSE_SCENE[h2]}の中に機会があります。`,
      ),
    },
  ]);

  // ---- 7. 三つの問い ----
  const step = phrase(asc, "step");
  add("自分に問いかける三つの問い", [
    tool && {
      kind: "questions",
      lines: asc && goal
        ? [`${q(tool)}を、これまでどんな場面で使ってきましたか。`, `${q(goal)}という言葉のどこに心が動きますか。`, "1つ目の力を2つ目のために使うなら、最初の一歩は何ですか。"]
        : [`${q(tool)}を、これまでどんな場面で使ってきましたか。`, ...(luggage ? [`${q(luggage)}が出るのは、どんなときですか。`] : []), "その力を誰かのために使うなら、最初の一歩は何ですか。"],
    },
    step && { kind: "box", label: "迷ったら、今日できること", lines: [`${step}。`] },
  ]);

  return sections;
}

export function synthesisText(sections: readonly SynthesisSection[]): string {
  return sections.map((s) => [
    `◇ ${s.heading}`,
    ...s.blocks.flatMap((b) => [
      ...(b.label || b.catch ? [[b.label ? `【${b.label}】` : "", b.catch ?? ""].join("")] : []),
      ...(b.kind === "questions" ? b.lines.map((x, i) => `${i + 1}. ${x}`) : b.lines),
    ]),
  ].join("\n")).join("\n\n");
}
