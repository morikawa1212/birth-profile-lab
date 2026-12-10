// SPDX-License-Identifier: AGPL-3.0-or-later
// 「ひと目で見る」画面の中身。計算結果と解説の短い句だけから作り、新しい判定や点数は加えない。
import { PLANET_LABELS } from "../../core/bodies";
import type { ModuleResult } from "../../core/types";
import type { EsotericData } from "../../modules/esoteric/index";
import type { NumerologyData } from "../../modules/numerology/index";
import type { VedicData } from "../../modules/vedic/index";
import { PLANETS, type WesternData } from "../../modules/western/index";
import type { ContentMap } from "../content";
import { phraseOf } from "../synthesisParts";

/** 星座の番号を4で割った余りの順 */
export const ELEMENTS = ["fire", "earth", "air", "water"] as const;
export type ElementId = typeof ELEMENTS[number];
export const ELEMENT_INFO: Readonly<Record<ElementId, { name: string; word: string }>> = {
  fire: { name: "火", word: "情熱" }, earth: { name: "地", word: "安定" }, air: { name: "風", word: "好奇心" }, water: { name: "水", word: "思いやり" },
};
/** 星座の番号を3で割った余りの順(活動宮・不動宮・柔軟宮) */
export const MOTIONS = ["hop", "breathe", "sway"] as const;
export type Motion = typeof MOTIONS[number];
export const MOTION_INFO: Readonly<Record<Motion, { mode: string; word: string; look: string }>> = {
  hop: { mode: "活動宮", word: "はじめる力", look: "ぴょんぴょん" }, breathe: { mode: "不動宮", word: "つづける力", look: "どっしり" }, sway: { mode: "柔軟宮", word: "変わる力", look: "ゆらゆら" },
};
const FACE_LOOK: Readonly<Record<ElementId, string>> = { fire: "元気な笑顔", earth: "おだやかな顔", air: "好奇心いっぱいの顔", water: "やさしい顔" };

export type PartId = "face" | "body" | "heart" | "star";
export interface Part { id: PartId; chip: string; lead: string; text: string; href: string }
export interface Look {
  /** ライフパス。からだの形になる */
  shape: number;
  /** 10の天体のエレメント。からだの色になる。時刻がないときは空 */
  drops: readonly ElementId[];
  main: ElementId | null;
  face: ElementId | null;
  heart: ElementId | null;
  star: boolean;
  motion: Motion;
}
export interface Stop { id: string; lead: string; text: string }
export type CardIcon = "love" | "act" | "role" | "grow" | "care" | "step";
export interface Card { id: CardIcon; front: string; text: string; why: string; href: string }
export interface Petal { house: number; word: string; count: number; stars: readonly string[]; element: ElementId }
export interface Light { label: string; words: readonly [string, string, string] }
export interface Glance {
  look: Look;
  parts: readonly Part[];
  /** キャラクターの見た目が何を表すか */
  secrets: readonly { label: string; text: string }[];
  road: readonly Stop[];
  cards: readonly Card[];
  energy: { counts: readonly { id: ElementId; stars: readonly string[] }[]; headline: string; motion: Motion } | null;
  places: { petals: readonly Petal[]; headline: string; scene: string } | null;
  lights: readonly Light[];
  /** 足りない入力。時刻がなければ "time"、場所だけなければ "place" */
  missing: "time" | "place" | null;
}

const PLACE_WORDS = ["自分", "お金", "学び", "家族", "創造", "仕事", "ふたり", "きずな", "探求", "社会", "仲間", "内面"] as const;
const PLACE_SCENES = [
  "自分らしく前に出るとき", "お金や好きなものを育てるとき", "学んだり話したりするとき", "家でくつろぐとき", "何かをつくって楽しむとき", "毎日の仕事や習慣の中",
  "だれかと一対一で向き合うとき", "人と深くつながるとき", "旅や学びで世界を広げるとき", "社会で役割を果たすとき", "仲間と一緒に動くとき", "ひとりで静かに過ごすとき",
] as const;
const LIGHT_SPHERES = [["lifes_work", "ライフワーク"], ["evolution", "進化"], ["radiance", "輝き"], ["purpose", "目的"]] as const;

export const elementOf = (signIndex: number): ElementId => ELEMENTS[signIndex % 4]!;

/** いちばん多いもの。同じ数なら全部 */
const tops = (counts: readonly number[]): number[] => {
  const max = Math.max(...counts);
  return counts.flatMap((n, i) => (n === max && n > 0 ? [i] : []));
};

export function buildGlance(modules: Readonly<Record<string, ModuleResult>>, content: ContentMap): Glance {
  const data = <T>(id: string): T | null => (modules[id]?.data as T | null | undefined) ?? null;
  const west = data<WesternData>("western");
  const vedic = data<VedicData>("vedic");
  const eso = data<EsotericData>("esoteric");
  const num = data<NumerologyData>("numerology");
  const sign = (p: { signId: string } | null | undefined, name: string): string => (p ? phraseOf(content, `west.sign.${p.signId}`, name) : "");
  const rashi = (id: string, name: string): string => (vedic?.planets[id] ? phraseOf(content, `vedic.rashi.${vedic.planets[id]!.signId}`, name) : "");
  const life = (name: string): string => (num ? phraseOf(content, `num.life_path.${num.lifePath}`, name) : "");

  const planets = west ? PLANETS.map((id) => ({ id, ...west.planets[id]! })) : [];
  const label = (id: string): string => PLANET_LABELS[id]!;
  const sun = west?.planets.sun ?? null;
  const moon = west?.planets.moon ?? null;
  const asc = west?.ascendant ?? null;
  const byElement = ELEMENTS.map((_, i) => planets.filter((p) => p.signIndex % 4 === i));
  const byMode = MOTIONS.map((_, i) => planets.filter((p) => p.signIndex % 3 === i).length);

  // 同じ数のときは太陽の星座を優先する
  const topElements = tops(byElement.map((x) => x.length));
  const main = sun ? ELEMENTS[topElements.includes(sun.signIndex % 4) ? sun.signIndex % 4 : topElements[0]!]! : null;
  const topModes = tops(byMode);
  const motion: Motion = sun ? MOTIONS[topModes.includes(sun.signIndex % 3) ? sun.signIndex % 3 : topModes[0]!]! : "breathe";

  const soul = eso?.points.asc ? phraseOf(content, `eso.sign.${eso.points.asc.position.signId}`, "act") : "";
  const look: Look = {
    shape: num?.lifePath ?? 0, drops: planets.map((p) => elementOf(p.signIndex)), main,
    face: asc ? elementOf(asc.signIndex) : null, heart: moon ? elementOf(moon.signIndex) : null, star: !!eso?.points.asc, motion,
  };

  // ---- キャラクターと吹き出し ----
  const parts: Part[] = [];
  const part = (id: PartId, chip: string, lead: string, text: string, href: string) => { if (text) parts.push({ id, chip, lead, text, href }); };
  part("body", "わたし", "ひとことで言うと", sign(sun, "sun") || (!west && life("theme") ? `${life("theme")}人` : ""), west ? "#western/sun" : "#numerology/life_path");
  part("face", "第一印象", "まわりから見ると", sign(asc, "asc"), "#western/asc");
  part("heart", "こころ", "ほっとするのは", sign(moon, "moon"), "#western/moon");
  part("star", "たましい", "魂が目指すのは", soul && `${soul}こと`, "#esoteric");

  const secrets = [
    main && { label: "色", text: "生まれたときの10の星が、火・地・風・水のどこにあったか" },
    num && { label: "形", text: `数秘術のライフパス「${num.lifePath}」` },
    asc && { label: "顔", text: `東の空にあった${asc.sign}（${FACE_LOOK[elementOf(asc.signIndex)]}）` },
    moon && { label: "ハート", text: `月があった${moon.sign}の色` },
    west && { label: "動き", text: `${MOTION_INFO[motion].word}が強いので「${MOTION_INFO[motion].look}」` },
  ].filter((x): x is { label: string; text: string } => !!x);

  // ---- まとめの道 ----
  const gift = vedic ? phraseOf(content, `vedic.nakshatra.${vedic.moonNakshatra.index}`, "gift") : "";
  const road: Stop[] = [
    { id: "now", lead: "あなたは", text: sign(sun, "sun") },
    { id: "gift", lead: "とくいなのは", text: gift || life("gift") },
    { id: "want", lead: "心が向かうのは", text: rashi("rahu", "want") },
    { id: "theme", lead: "一生かけて育てるのは", text: life("theme") && `${life("theme")}こと` },
  ].filter((s) => s.text);

  // ---- トリセツのカード ----
  const at = (id: string): string => (west ? `${label(id)}が${west.planets[id]!.sign}にあるから` : "");
  const all: Card[] = [
    { id: "love", front: "愛し方", text: sign(west?.planets.venus, "venus"), why: at("venus"), href: "#western/venus" },
    { id: "act", front: "動き方", text: sign(west?.planets.mars, "mars"), why: at("mars"), href: "#western/mars" },
    { id: "role", front: "たよられる役", text: sign(west?.mc, "mc"), why: west?.mc ? `空の高いところに${west.mc.sign}があるから` : "", href: "#western/mc" },
    { id: "grow", front: "のびしろ", text: sign(west?.planets.saturn, "saturn"), why: at("saturn"), href: "#western/saturn" },
    { id: "care", front: "ちょっと注意", text: (sign(sun, "trap") || life("trap")).replace(/(です)?。$/, ""), why: sun ? at("sun") : `ライフパスが${num?.lifePath}だから`, href: sun ? "#western/sun" : "#numerology/life_path" },
    { id: "step", front: "今日のひと押し", text: sign(sun, "step") || life("step"), why: sun ? at("sun") : `ライフパスが${num?.lifePath}だから`, href: sun ? "#western/sun" : "#numerology/life_path" },
  ];

  // ---- エネルギー ----
  const energy = west ? {
    counts: ELEMENTS.map((id, i) => ({ id, stars: byElement[i]!.map((p) => label(p.id)) })),
    headline: topElements.length > 2 ? "いろいろな力をバランスよく" : `${topElements.map((i) => ELEMENT_INFO[ELEMENTS[i]!].word).join("と")}がたっぷり`,
    motion,
  } : null;

  // ---- 光が集まる場所 ----
  let places: Glance["places"] = null;
  if (west?.houses.status === "calculated") {
    const petals: Petal[] = PLACE_WORDS.map((word, i) => {
      const stars = planets.filter((p) => p.house === i + 1).map((p) => label(p.id));
      return { house: i + 1, word, count: stars.length, stars, element: elementOf(i) };
    });
    const top = tops(petals.map((p) => p.count));
    places = {
      petals,
      headline: top.length > 2 ? "いろんな場所が光っています" : `光が集まるのは${top.map((i) => `「${PLACE_WORDS[i]}」`).join("と")}`,
      scene: PLACE_SCENES[top[0]!]!,
    };
  }

  // ---- 闇から光へ。遺伝子易経は3つの言葉を並べるだけにする ----
  const lights = LIGHT_SPHERES.flatMap(([id, name]): Light[] => {
    const item = modules.gene_keys?.items.find((i) => i.id === id);
    const words = (item?.contentKeys.map((k) => content.get(k)?.summary).find(Boolean) ?? "").split(" → ");
    return words.length === 3 ? [{ label: name, words: [words[0]!, words[1]!, words[2]!] }] : [];
  });

  return { look, parts, secrets, road, cards: all.filter((c) => c.text), energy, places, lights, missing: !west ? "time" : !asc ? "place" : null };
}

export const placeScene = (house: number): string => PLACE_SCENES[house - 1]!;
