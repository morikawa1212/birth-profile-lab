// SPDX-License-Identifier: AGPL-3.0-or-later
// 体系ごとの総合的な読み解きと、概要の「5つの角度から見たあなた」をまとめる。
import type { ModuleResult } from "../core/types";
import { RULER_LABELS } from "../modules/esoteric/data";
import type { EsotericData } from "../modules/esoteric/index";
import type { NumerologyData } from "../modules/numerology/index";
import type { VedicData } from "../modules/vedic/index";
import type { WesternData } from "../modules/western/index";
import type { ContentMap } from "./content";
import { buildSynthesis } from "./esotericSynthesis";
import { buildNumerologySynthesis } from "./numerologySynthesis";
import type { Level } from "./readingLevel";
import { L, phraseOf, quote as q, sectionList, type SynthesisBlock, type SynthesisSection } from "./synthesisParts";
import { buildVedicSynthesis } from "./vedicSynthesis";
import { buildWesternSynthesis } from "./westernSynthesis";
import { PLANET_LABELS } from "../core/bodies";

export function moduleSynthesis(m: ModuleResult, content: ContentMap, level: Level): SynthesisSection[] {
  if (!m.data) return [];
  switch (m.moduleId) {
    case "western": return buildWesternSynthesis(m.data as WesternData, content, level);
    case "vedic": return buildVedicSynthesis(m.data as VedicData, content, level);
    case "esoteric": return buildSynthesis(m.data as EsotericData, content, level);
    case "numerology": return buildNumerologySynthesis(m.data as NumerologyData, content, level);
    default: return [];
  }
}

const NEED_TIME = "生まれた時刻を入れると読めます";
const ESO_BODY: Readonly<Record<string, string>> = { ...PLANET_LABELS, earth: "地球", vulcan: "ヴァルカン" };

/** 概要の読み解き。体系ごとに一つずつ、いちばん大切な言葉を並べる。体系をまたいだ判定はしない */
export function overviewSynthesis(modules: Readonly<Record<string, ModuleResult>>, content: ContentMap, level: Level): SynthesisSection[] {
  const easy = level === "easy";
  const expert = level === "expert";
  const data = <T>(id: string): T | null => (modules[id]?.data as T | null | undefined) ?? null;
  const west = data<WesternData>("western");
  const vedic = data<VedicData>("vedic");
  const eso = data<EsotericData>("esoteric");
  const num = data<NumerologyData>("numerology");
  const { sections, add } = sectionList();

  const sun = west ? phraseOf(content, `west.sign.${west.planets.sun!.signId}`, "sun") : "";
  const moon = west ? phraseOf(content, `west.sign.${west.planets.moon!.signId}`, "moon") : "";
  const gift = vedic ? phraseOf(content, `vedic.nakshatra.${vedic.moonNakshatra.index}`, "gift") : "";
  const asc = eso?.points.asc;
  const goal = asc ? phraseOf(content, `eso.sign.${asc.position.signId}`, "goal") : "";
  const theme = num ? phraseOf(content, `num.life_path.${num.lifePath}`, "theme") : "";
  const gk = modules.gene_keys?.items.find((i) => i.id === "lifes_work");
  const gkSummary = gk?.contentKeys.map((k) => content.get(k)?.summary).find(Boolean) ?? "";

  // ---- 1. つなげて読む ----
  const story = L(
    sun && `あなたは${q(sun)}です。`,
    gift && `${q(gift)}を才能として持って生まれました。`,
    moon && `心がほっとするのは${q(moon)}です。`,
    theme && `人生を通して${q(`${theme}こと`)}を学んでいます。`,
    goal && `そして魂は${q(`${goal}こと`)}を目指しています。`,
  );
  add("ひとことで言うと", [
    story.length > 1 && { kind: "strong", lines: story },
    story.length > 1 && { kind: "plain", lines: L("5つの体系は、同じあなたを違う角度から照らしています。", "しっくりくる言葉から読んでみてください。") },
  ]);

  // ---- 2. 体系ごとのひとこと ----
  const block = (label: string, text: string, waiting: string, lines: readonly string[], strong = false): SynthesisBlock | null =>
    text ? { kind: strong ? "strong" : "box", row: "angles", label, catch: text, lines } : waiting ? { kind: "box", row: "angles", label, catch: waiting, lines: [] } : null;
  const wait = (id: string): string => (modules[id]?.status === "unavailable" ? NEED_TIME : "");
  const ruler = asc?.rulers.esoteric;
  add("5つの角度から見たあなた", [
    block("西洋占星術：どんな人か", sun, wait("western"), west ? L(
      easy ? "太陽の星座から読んだ、あなたらしさの中心です。" : `太陽は${west.planets.sun!.sign}、月は${west.planets.moon!.sign}${west.ascendant ? `、ASCは${west.ascendant.sign}` : ""}です。`,
      expert && west.mc && `MCは${west.mc.sign}にあり、${phraseOf(content, `west.sign.${west.mc.signId}`, "mc") || "社会での役割"}を示します。`,
    ) : []),
    block("インド占星術：何を持って生まれたか", gift, wait("vedic"), vedic ? L(
      easy ? "月の場所から読んだ、生まれつきの才能です。" : `月のナクシャトラは${vedic.moonNakshatra.name}${vedic.lagna ? `、ラグナは${vedic.lagna.sign}` : ""}です。`,
      expert && `月は${vedic.planets.moon!.sign}にあり、ナクシャトラの第${vedic.moonNakshatra.pada}パーダに入ります。`,
    ) : []),
    block("秘教占星術：何のために生まれたか", goal && `${goal}こと`, wait("esoteric") || (eso && !asc ? "生まれた場所を入れると読めます" : ""), asc && ruler ? L(
      easy ? "ASC（生まれた瞬間に東の空から昇ってきた星座）から読んだ、魂の目的です。" : `ASCは${asc.position.sign}、${RULER_LABELS.esoteric}は${ESO_BODY[ruler]}です。`,
      expert && `${ESO_BODY[ruler]}は第${eso!.bodies[ruler].ray}光線を伝えます。`,
    ) : [], true),
    block("数秘術：人生のテーマ", theme && `${theme}こと`, "", num ? L(easy ? "生年月日の数字から読んだ、一生のテーマです。" : `ライフパスは${num.lifePath}、誕生数は${num.birthday}です。`) : []),
    block("遺伝子易経：日々の中で見つめること", gkSummary, wait("gene_keys"), gk ? L(
      easy ? "ライフワークの鍵を、心の闇 → 天の才 → 天の光の順に並べています。" : `ライフワークの${gk.display}を、心の闇 → 天の才 → 天の光の順に並べています。`,
    ) : []),
  ]);
  return sections;
}
