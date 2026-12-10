// SPDX-License-Identifier: AGPL-3.0-or-later
// インド占星術の総合的な読み解き。月の宿(ナクシャトラ)・月・ラグナを中心に、生まれ持ったものと人生の流れを読む。
import { PLANET_LABELS } from "../core/bodies";
import { formatDegree, type ZodiacPosition } from "../core/zodiac";
import type { VedicData, VedicPlanet } from "../modules/vedic/index";
import type { ContentMap } from "./content";
import type { Level } from "./readingLevel";
import { L, phraseOf, quote as q, sectionList, type SynthesisSection } from "./synthesisParts";

const LABEL: Readonly<Record<string, string>> = { ...PLANET_LABELS, rahu: "ラーフ", ketu: "ケートゥ" };
/** 星座の支配星(牡羊座から順) */
const LORD = ["mars", "venus", "mercury", "moon", "sun", "mercury", "venus", "mars", "jupiter", "saturn", "saturn", "jupiter"] as const;
/** 高揚する星座の番号。減衰は正反対の星座 */
const EXALTED: Readonly<Record<string, number>> = { sun: 0, moon: 1, mercury: 5, venus: 11, mars: 9, jupiter: 3, saturn: 6 };

/** 星座による力の強さ。どれでもなければ null */
export function dignity(id: string, signIndex: number): "高揚" | "自分の星座" | "減衰" | null {
  const e = EXALTED[id];
  if (e === undefined) return null;
  if (signIndex === e) return "高揚";
  if (LORD[signIndex] === id) return "自分の星座";
  return signIndex === (e + 6) % 12 ? "減衰" : null;
}

export function buildVedicSynthesis(d: VedicData, content: ContentMap, level: Level): SynthesisSection[] {
  const easy = level === "easy";
  const expert = level === "expert";
  const rashi = (p: ZodiacPosition | null | undefined, name: string): string => (p ? phraseOf(content, `vedic.rashi.${p.signId}`, name) : "");
  const graha = (id: string, name: "theme" | "power"): string => phraseOf(content, `vedic.graha.${id}`, name);
  const scene = (house: number | undefined): string => (house ? phraseOf(content, `vedic.bhava.${house}`, "scene") : "");
  const nak = (name: "gift" | "care" | "step"): string => phraseOf(content, `vedic.nakshatra.${d.moonNakshatra.index}`, name);
  const planet = (id: string): VedicPlanet => d.planets[id]!;
  const place = (p: ZodiacPosition & { house?: number }): string =>
    easy ? p.sign : `${p.sign}${expert ? ` ${formatDegree(p.degreeInSign)}` : ""}${p.house ? ` 第${p.house}室` : ""}`;
  const { sections, add } = sectionList();

  const moon = planet("moon");
  const lagna = d.lagna;
  const gift = nak("gift");
  const moonText = rashi(moon, "moon");
  const lagnaText = rashi(lagna, "lagna");
  const star = `${d.moonNakshatra.name}${easy ? "" : ` 第${d.moonNakshatra.pada}パーダ`}`;

  // ---- 1. 生まれ持ったもの ----
  add("あなたが生まれ持ったもの", [
    {
      kind: "plain",
      lines: L(
        "インド占星術は「私は何を持って生まれてきたのか」を教えてくれます。",
        "とくに大切にするのは月です。",
        easy ? "星座の区切り方が西洋と違うため、星座が一つ前にずれることがあります。" : "実際の星の位置に合わせた黄道帯を使うため、西洋占星術と星座が変わることがあります。",
      ),
    },
    gift && { kind: "strong", row: "born", label: `生まれつきの才能（月の宿 ${star}）`, catch: gift, lines: L(easy ? "月の宿とは、空の月の通り道を27に分けたものです。" : "月の宿は「ナクシャトラ」と呼ばれ、月の通り道を27に分けたものです。", nak("care") && `その力が強く出すぎると、${nak("care")}`) },
    moonText && { kind: "box", row: "born", label: `心の性質（月 ${place(moon)}）`, catch: moonText, lines: L(easy ? "うれしいときや不安なときに顔を出す心です。" : scene(moon.house) && `心が動きやすいのは、${scene(moon.house)}です。`) },
    lagna
      ? lagnaText && { kind: "box", row: "born", label: `生き方の土台（ラグナ ${place(lagna)}）`, catch: lagnaText, lines: L(easy ? "ラグナは、生まれた瞬間に東の空から昇ってきた星座です。" : `ラグナの${lagna.sign}が第1室になり、人生全体の出発点になります。`) }
      : { kind: "box", row: "born", label: "生き方の土台（ラグナ）", catch: "まだ分かりません", lines: ["ラグナを知るには、生まれた場所が必要です。"] },
  ]);

  // ---- 2. 人生の舵を取る星 ----
  if (lagna) {
    const lord = LORD[lagna.signIndex]!;
    const p = planet(lord);
    if (graha(lord, "power")) add("人生の舵を取る星", [{
      kind: "strong", label: easy ? "あなたの人生を導く星" : `ラグナの支配星（${LABEL[lord]} ${place(p)}）`, catch: easy ? LABEL[lord]! : `${graha(lord, "power")}力`,
      lines: L(
        easy ? `${LABEL[lord]}は、${graha(lord, "power")}力をくれます。` : `ラグナの${lagna.sign}を受け持つ${LABEL[lord]}が、人生の舵を取ります。`,
        scene(p.house) && `その力がいちばん生きるのは、${scene(p.house)}です。`,
        !easy && rashi(p, "nature") && `${p.sign}にあるため、${rashi(p, "nature")}形で表れます。`,
        p.house === 1 && "舵を取る星が自分自身の部屋にあります。自分の力で人生を動かしていく配置です。",
      ),
    }]);
  }

  // ---- 3. 手放すものと向かうもの ----
  const rahu = planet("rahu");
  const ketu = planet("ketu");
  add("手放していくものと、引き寄せられるもの", [
    rashi(ketu, "have") && {
      kind: "box", row: "node", label: `もう身についているもの（ケートゥ ${place(ketu)}）`, catch: rashi(ketu, "have"),
      lines: L("昔から得意で、がんばらなくてもできることです。", scene(ketu.house) && `${scene(ketu.house)}では、こだわりを手放すほど楽になります。`),
    },
    rashi(rahu, "want") && {
      kind: "strong", row: "node", label: `強く引き寄せられるもの（ラーフ ${place(rahu)}）`, catch: rashi(rahu, "want"),
      lines: L("初めてで不安でも、なぜか心が向かうことです。", scene(rahu.house) && `${scene(rahu.house)}で、新しい経験が増えていきます。`),
    },
    { kind: "plain", lines: L(easy ? "得意なことに戻りすぎず、心が向かうほうへ少しずつ進んでみてください。" : "ラーフとケートゥは、いつも正反対にあります。得意なことを土台にして、心が向かうほうへ進む道を示します。") },
  ]);

  // ---- 4. 恵みと鍛錬 ----
  const jupiter = planet("jupiter");
  const saturn = planet("saturn");
  if (lagna) add("恵みが入るところと、鍛えられるところ", [
    scene(jupiter.house) && { kind: "box", row: "gain", label: `恵みが入るところ（木星 ${place(jupiter)}）`, catch: scene(jupiter.house), lines: L("人に教えたり分け合ったりすると、恵みが大きくなります。") },
    scene(saturn.house) && { kind: "box", row: "gain", label: `鍛えられるところ（土星 ${place(saturn)}）`, catch: scene(saturn.house), lines: L("時間はかかりますが、続けた分だけ確かな力になります。") },
  ]);

  // ---- 5. 星の力の強さ ----
  if (!easy) {
    const strength: Readonly<Record<string, string>> = { 高揚: "いちばん力を出しやすい星座にあります。", 自分の星座: "自分の家にいるように落ち着いて働きます。", 減衰: "意識して育てるほど力を発揮します。" };
    const list = Object.keys(EXALTED).map((id) => ({ id, p: planet(id), d: dignity(id, planet(id).signIndex) })).filter((x) => x.d);
    const retro = Object.keys(EXALTED).filter((id) => planet(id).retrograde).map((id) => LABEL[id]!);
    add("星の力の強さ", [
      ...list.slice(0, expert ? list.length : 3).map((x) => ({ kind: "box" as const, label: `${LABEL[x.id]}（${x.p.sign}）${expert ? `：${x.d}` : ""}`, lines: L(`${LABEL[x.id]}は、${strength[x.d!]}`, graha(x.id, "power") && `${graha(x.id, "power")}力に関わります。`) })),
      expert && retro.length > 0 && { kind: "box", label: "逆行している星", lines: L(`${retro.join("、")}が逆行しています。`, "インド占星術では、逆行する星は力が強まると読みます。") },
    ]);
  }

  // ---- 6. 三つの問い ----
  add("自分に問いかける三つの問い", [
    gift && {
      kind: "questions",
      lines: [`${q(gift)}を感じたのは、どんなときですか。`, moonText ? `${q(moonText)}が動くのは、誰といるときですか。` : "心が動くのは、誰といるときですか。", rashi(rahu, "want") ? `${q(rashi(rahu, "want"))}へ向かうなら、最初の一歩は何ですか。` : "その力を使うなら、最初の一歩は何ですか。"],
    },
    nak("step") && { kind: "box", label: "迷ったら、今日できること", lines: [`${nak("step")}。`] },
  ]);
  return sections;
}
