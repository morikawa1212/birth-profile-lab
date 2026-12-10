// SPDX-License-Identifier: AGPL-3.0-or-later
// 西洋占星術とインド占星術の1項目(天体と星座とハウスの組み合わせ)を、その人に合わせた短い文にする。
import { PLANET_LABELS } from "../core/bodies";
import type { ResultItem } from "../core/types";
import type { ContentMap } from "./content";
import type { Level } from "./readingLevel";
import { HOUSE_SCENE, L, phraseOf, quote as q } from "./synthesisParts";
import { ASPECT_READ } from "./westernSynthesis";

const keyOf = (item: ResultItem, prefix: string): string => item.contentKeys.find((k) => k.startsWith(prefix))?.slice(prefix.length) ?? "";

/** 天体ごとの「あなたの場合」。句は星座の解説から引く */
const WEST: Readonly<Record<string, readonly [phrase: string, lead: string, text: (t: string) => string, when?: string]>> = {
  sun: ["sun", "太陽は、生き方の中心を表します。", (t) => `あなたの軸は${q(t)}です。`, "輝きやすいのは"],
  moon: ["moon", "月は、心の動きを表します。", (t) => `あなたがほっとするのは${q(t)}です。`, "心が動きやすいのは"],
  mercury: ["mercury", "水星は、考え方と話し方を表します。", (t) => `あなたには${q(t)}ところがあります。`, "考えが冴えるのは"],
  venus: ["venus", "金星は、好きなものと愛し方を表します。", (t) => `あなたには${q(t)}ところがあります。`, "愛情を感じやすいのは"],
  mars: ["mars", "火星は、やる気と動き方を表します。", (t) => `あなたには${q(t)}ところがあります。`, "やる気が出るのは"],
  jupiter: ["jupiter", "木星は、道が広がるところを表します。", (t) => `あなたの道を広げるのは${q(t)}です。`, "広がりやすいのは"],
  saturn: ["saturn", "土星は、時間をかけて育つところを表します。", (t) => `あなたが育てていくのは${q(t)}です。`, "鍛えられるのは"],
  asc: ["asc", "ASCは、人から見た印象を表します。", (t) => `あなたは${q(t)}に見えます。`],
  mc: ["mc", "MCは、社会での役割を表します。", (t) => `あなたに合うのは${q(t)}です。`],
};
const OUTER: Readonly<Record<string, string>> = {
  uranus: "天王星は、古いやり方を新しくする力を表します。", neptune: "海王星は、夢や目に見えないものを感じ取る力を表します。", pluto: "冥王星は、深いところから生まれ変わる力を表します。",
};

function western(item: ResultItem, content: ContentMap, level: Level): string[] {
  if (item.group === "aspects") {
    const [a, b, aspect] = item.id.split("-") as [string, string, string];
    const [x, y] = [a, b].map((p) => phraseOf(content, `west.planet.${p}`, "theme")) as [string, string];
    return x && y ? [`${q(x)}と${q(y)}${ASPECT_READ[aspect]}`].flatMap((t) => L(t)) : [];
  }
  const sign = keyOf(item, "west.sign.");
  const house = Number(keyOf(item, "west.house."));
  const inHouse = house && level !== "easy" ? `第${house}ハウスにあるため、` : "";
  const retro = level !== "easy" && item.value.retrograde === true && "逆行しているため、外に出す前に内側で深まります。";
  if (OUTER[item.id]) {
    if (!phraseOf(content, `west.planet.${item.id}`, "theme")) return [];
    return L(OUTER[item.id], "動きがゆっくりなので、同じ世代の人と共通しやすい星です。", house && `${inHouse || "あなたの場合は、"}${HOUSE_SCENE[house]}の中で表れやすくなります。`, retro);
  }
  const w = WEST[item.id];
  const text = w ? phraseOf(content, `west.sign.${sign}`, w[0]) : "";
  return w && text ? L(w[1], w[2](text), house && w[3] && `${inHouse}${w[3]}${inHouse ? "" : "、"}${HOUSE_SCENE[house]}の中です。`, retro) : [];
}

const GRAHA: Readonly<Record<string, string>> = { ...PLANET_LABELS, rahu: "ラーフ", ketu: "ケートゥ" };

function vedic(item: ResultItem, content: ContentMap, level: Level): string[] {
  const easy = level === "easy";
  const rashi = (name: string) => phraseOf(content, `vedic.rashi.${keyOf(item, "vedic.rashi.")}`, name);
  if (item.id === "lagna") return rashi("lagna") ? L("ラグナは、生まれた瞬間に東の空から昇ってきた星座です。", `あなたの土台は${q(rashi("lagna"))}です。`) : [];
  if (item.id === "moon_nakshatra") {
    const nak = (name: string) => phraseOf(content, `vedic.nakshatra.${keyOf(item, "vedic.nakshatra.")}`, name);
    return nak("gift") ? L(easy ? "月の宿（ナクシャトラ）は、月の通り道を27に分けたものです。" : "ナクシャトラは、月の通り道を27に分けた月の宿です。", `あなたの生まれつきの才能は${q(nak("gift"))}です。`, nak("care") && `その力が強く出すぎると、${nak("care")}`) : [];
  }
  const theme = phraseOf(content, `vedic.graha.${item.id}`, "theme");
  if (!theme) return [];
  const house = keyOf(item, "vedic.bhava.");
  const scene = phraseOf(content, `vedic.bhava.${house}`, "scene");
  const mine = item.id === "moon" ? rashi("moon") && `あなたの中には${q(rashi("moon"))}があります。`
    : item.id === "rahu" ? rashi("want") && `あなたが引き寄せられるのは${q(rashi("want"))}です。`
      : item.id === "ketu" ? rashi("have") && `あなたに身についているのは${q(rashi("have"))}です。`
        : rashi("nature") && `あなたの場合は、${rashi("nature")}形で表れます。`;
  return L(`${GRAHA[item.id]}は、${theme}を表します。`, mine, scene && `${easy ? "とくに" : `第${house}室にあるため`}、${scene}に表れやすくなります。`);
}

/** その人に合わせた短い文。句がそろわないときは空 */
export function itemReading(item: ResultItem, content: ContentMap, level: Level): string[] {
  const k = item.contentKeys[0] ?? "";
  return k.startsWith("west.") ? western(item, content, level) : k.startsWith("vedic.") ? vedic(item, content, level) : [];
}
