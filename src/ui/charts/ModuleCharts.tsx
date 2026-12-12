// SPDX-License-Identifier: AGPL-3.0-or-later
// 西洋占星術・インド占星術・遺伝子易経のチャート。天体や配置を選ぶと、その場に解説を出す。
import { useState } from "preact/hooks";
import type { ModuleResult, ResultItem } from "../../core/types";
import { SIGNS } from "../../core/zodiac";
import type { GeneKeysData } from "../../modules/gene_keys/index";
import type { VedicData } from "../../modules/vedic/index";
import type { WesternData } from "../../modules/western/index";
import type { ContentMap } from "../content";
import { Explanation } from "../Explanation";
import { Wheel, type WheelAspect } from "./Wheel";
import { lineName } from "../geneKeysLines";

const GLYPH: Readonly<Record<string, string>> = {
  sun: "太", moon: "月", mercury: "水", venus: "金", mars: "火", jupiter: "木", saturn: "土", uranus: "天", neptune: "海", pluto: "冥", rahu: "ラ", ketu: "ケ",
};
const ASPECT_KIND: Readonly<Record<string, WheelAspect["kind"]>> = { trine: "harmony", sextile: "harmony", square: "tension", opposition: "tension", conjunction: "neutral" };

/** 選んだ項目の値と解説。項目のページへのリンクも添える */
export function SelectionPanel({ module: m, itemId, content }: { module: ModuleResult; itemId: string; content: ContentMap }) {
  const item = m.items.find((i) => i.id === itemId);
  if (!item) return null;
  return (
    <div class="body-panel" aria-live="polite">
      <h3>{item.label}: {item.display}</h3>
      <Explanation keys={item.contentKeys} content={content} item={item} />
      <p><a href={`#${m.moduleId}/${item.id}`}>{item.label}のページで詳しく読む</a></p>
    </div>
  );
}

export function WesternChart({ module: m, content, report = false }: { module: ModuleResult; content: ContentMap; report?: boolean }) {
  const d = m.data as WesternData;
  const [selected, setSelected] = useState<string | null>(null);
  const points = Object.entries(d.planets).map(([id, p]) => ({ id, glyph: GLYPH[id]!, label: m.items.find((i) => i.id === id)?.label ?? id, longitude: p.longitude }));
  const aspects = d.aspects.filter((x) => x.aspect !== "conjunction").map((x) => ({ a: x.a, b: x.b, kind: ASPECT_KIND[x.aspect]! }));
  return (
    <section class="card" aria-labelledby="west-chart-title">
      <h2 id="west-chart-title">チャート</h2>
      <Wheel title={`西洋占星術の出生チャート。${points.map((p) => p.label).join("、")}`} points={points}
        cusps={d.houses.status === "calculated" ? d.houses.cusps : null} asc={d.ascendant?.longitude ?? null} mc={d.mc?.longitude ?? null}
        aspects={aspects} selected={selected} onSelect={report ? undefined : setSelected} />
      <p class="note chart-legend lines">
        <span>{d.ascendant ? "太い線がASC、細い線がMC（空の高いところ）です。" : "出生地がないため、ASCとハウスは描いていません。"}</span>
        {!d.ascendant && <span>牡羊座0°を左に置いています。</span>}
        <span>中央の<b class="legend-harmony">青い線</b>は、助け合う星どうし（三分・六分）です。</span>
        <span>中央の<b class="legend-tension">赤い線</b>は、張り合う星どうし（矩・衝）です。</span>
        {!report && <span>星を押すと、その星の説明が出ます。</span>}
      </p>
      {!report && selected && <SelectionPanel module={m} itemId={selected} content={content} />}
    </section>
  );
}

/** 南インド式の配置。星座の位置が固定で、魚座が左上 */
const SOUTH_CELLS: readonly [number, number][] = [
  [0, 1], [0, 2], [0, 3], [1, 3], [2, 3], [3, 3], [3, 2], [3, 1], [3, 0], [2, 0], [1, 0], [0, 0],
];

export function VedicChart({ module: m, content, report = false }: { module: ModuleResult; content: ContentMap; report?: boolean }) {
  const d = m.data as VedicData;
  const [selected, setSelected] = useState<string | null>(null);
  const bySign = new Map<number, string[]>();
  for (const [id, p] of Object.entries(d.planets)) bySign.set(p.signIndex, [...(bySign.get(p.signIndex) ?? []), id]);
  const label = (id: string) => m.items.find((i) => i.id === id)?.label ?? id;
  return (
    <section class="card" aria-labelledby="vedic-chart-title">
      <h2 id="vedic-chart-title">チャート(南インド式)</h2>
      <div class="rasi-grid" role="group" aria-label="ラーシ・チャート。星座の位置は固定で、左上が魚座、時計回りに牡羊座から並びます">
        {SOUTH_CELLS.map(([row, col], sign) => {
          const isLagna = d.lagna?.signIndex === sign;
          return (
            <div key={sign} class={`rasi-cell${isLagna ? " is-lagna" : ""}`} style={{ gridRow: row + 1, gridColumn: col + 1 }}>
              <span class="rasi-name">{SIGNS[sign]}{isLagna && <strong class="lagna-mark">ラグナ</strong>}</span>
              <span class="rasi-bodies">
                {(bySign.get(sign) ?? []).map((id) => {
                  const retro = d.planets[id]!.retrograde && id !== "rahu" && id !== "ketu";
                  const name = `${label(id)}${retro ? "(逆行)" : ""}`;
                  const glyph = <>{GLYPH[id]}{retro ? <small>R</small> : null}</>;
                  return report
                    ? <span key={id} class="graha" role="img" aria-label={name}>{glyph}</span>
                    : <button key={id} type="button" class="graha" aria-pressed={selected === id} aria-label={name} onClick={() => setSelected(id)}>{glyph}</button>;
                })}
              </span>
            </div>
          );
        })}
        <div class="rasi-center"><span>ラーシ(D1)</span><small>サイデリアル</small></div>
      </div>
      <p class="note chart-legend lines">
        <span>{d.lagna ? "枠で囲んだ星座がラグナです。" : "出生地がないため、ラグナは保留しています。"}</span>
        <span>「ラ」はラーフ、「ケ」はケートゥ、小さな「R」は逆行です。</span>
        {!report && <span>星を押すと、その星の説明が出ます。</span>}
      </p>
      {!report && selected && <SelectionPanel module={m} itemId={selected} content={content} />}
    </section>
  );
}

/**
 * 遺伝子易経のチャート。スフィアの配置とつながりは一般的なホロジェネティック・プロファイルの並びに合わせ、
 * 図の見た目(色・形・装飾)はこのサイト独自にする。コアと天職は同じ配置なので1つの枠で示す。
 * 枠の中には、スフィアの名前、鍵.ライン、その鍵の心の闇・天の才・天の光を並べる。
 */
/** 2つの道に含まれるスフィアは、両方の色で塗る */
type GkPath = "activation" | "venus" | "pearl" | "core" | "lw" | "purpose";
/** 枠の大きさと、縦横の並び。col は5列(左から)、row は7段(上から) */
const GK_W = 124, GK_H = 126, GK_COL = 72, GK_ROW = 148, GK_X0 = 72, GK_Y0 = 73;
const GK_NODES: readonly { id: string; items: readonly string[]; label: string; col: number; row: number; path: GkPath }[] = [
  { id: "lifes_work", items: ["lifes_work"], label: "ライフワーク", col: 2, row: 0, path: "lw" },
  { id: "pearl", items: ["pearl"], label: "パール", col: 2, row: 1, path: "pearl" },
  { id: "vocation", items: ["vocation", "core"], label: "天職・コア", col: 1, row: 2, path: "core" },
  { id: "culture", items: ["culture"], label: "文化", col: 3, row: 2, path: "pearl" },
  { id: "radiance", items: ["radiance"], label: "輝き", col: 0, row: 3, path: "activation" },
  { id: "sq", items: ["sq"], label: "SQ", col: 2, row: 3, path: "venus" },
  { id: "evolution", items: ["evolution"], label: "進化", col: 4, row: 3, path: "activation" },
  { id: "iq", items: ["iq"], label: "IQ", col: 1, row: 4, path: "venus" },
  { id: "eq", items: ["eq"], label: "EQ", col: 3, row: 4, path: "venus" },
  { id: "attraction", items: ["attraction"], label: "引き寄せ", col: 2, row: 5, path: "venus" },
  { id: "purpose", items: ["purpose"], label: "目的", col: 2, row: 6, path: "purpose" },
];
/**
 * スフィアどうしの線。離れたスフィアを結ぶ線は、間の枠の裏を通るとつながって見えるため、外側を折れ線で回す。
 * down: 始まりの枠の横から出て、終わりの枠の上に入る(dy は出る高さのずれ) / up: 始まりの枠の下から出て、終わりの枠の横に入る
 */
type GkEdge = readonly [string, string, "activation" | "venus" | "pearl", ({ kind: "down"; dy: number } | { kind: "up" })?];
const GK_EDGES: readonly GkEdge[] = [
  ["lifes_work", "evolution", "activation", { kind: "down", dy: -26 }], ["radiance", "evolution", "activation"], ["radiance", "purpose", "activation", { kind: "up" }],
  ["purpose", "attraction", "venus"], ["attraction", "iq", "venus"], ["iq", "eq", "venus"], ["eq", "sq", "venus"], ["sq", "vocation", "venus"],
  ["vocation", "culture", "pearl"], ["culture", "pearl", "pearl"], ["pearl", "vocation", "pearl"],
  ["lifes_work", "vocation", "pearl", { kind: "down", dy: 26 }], ["lifes_work", "pearl", "pearl"], ["lifes_work", "culture", "pearl", { kind: "down", dy: 26 }],
];
const GK_VIEW_W = GK_X0 * 2 + GK_COL * 4, GK_VIEW_H = GK_Y0 * 2 + GK_ROW * 6;
const center = (n: { col: number; row: number }) => ({ x: GK_X0 + n.col * GK_COL, y: GK_Y0 + n.row * GK_ROW });
/** 2つの道に含まれるスフィアの、左上と右下の色 */
const SPLIT: Partial<Record<GkPath, readonly ["activation" | "venus" | "pearl", "activation" | "venus" | "pearl"]>> = {
  core: ["pearl", "venus"], lw: ["activation", "pearl"], purpose: ["activation", "venus"],
};
const GK_STAGES = ["闇", "才", "光"] as const;
/** 心の闇・天の才・天の光。鍵の解説の要約(「苦闘 → 粘り強さ → 名誉」)から取り出す */
export function keyStages(item: ResultItem | undefined, content: ContentMap): string[] {
  const key = item?.contentKeys.find((k) => k.startsWith("gk.key."));
  const parts = (key ? content.get(key)?.summary ?? "" : "").split("→").map((x) => x.trim()).filter(Boolean);
  return parts.length === 3 ? parts : [];
}
/** そのスフィアでのラインの名前(「創造する人」など)。解説がなければ空 */
export function sphereLineName(sphere: string, item: ResultItem | undefined, content: ContentMap): string {
  const line = item?.contentKeys.find((k) => /^gk\.line\.\d$/.test(k))?.slice(8);
  return line ? lineName(content.get(`gk.sphere.${sphere}.line.${line}`)?.title) ?? "" : "";
}

/** 言葉の欄の幅(枠の幅から、左右の余白と「闇・才・光」の印を除いたもの)に収まる文字の大きさ */
const wordSize = (word: string): number => Math.min(13, 90 / word.length);

export function GeneKeysChart({ module: m, content, report = false }: { module: ModuleResult; content: ContentMap; report?: boolean }) {
  const d = m.data as GeneKeysData;
  const [selected, setSelected] = useState<string | null>(null);
  const at = new Map(GK_NODES.map((n) => [n.id, center(n)]));
  // 線は枠の縁で止め、枠の中の文字にかからないようにする
  const edge = ([a, b, , route]: GkEdge): string => {
    const p = at.get(a)!, q = at.get(b)!;
    const side = (from: { x: number }, to: { x: number }) => from.x + (to.x > from.x ? GK_W / 2 : -GK_W / 2);
    if (route?.kind === "down") return `M ${side(p, q)} ${p.y + route.dy} H ${q.x} V ${q.y - GK_H / 2}`;
    if (route?.kind === "up") return `M ${p.x} ${p.y + GK_H / 2} V ${q.y} H ${side(q, p)}`;
    const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy);
    const out = Math.min(dx ? GK_W / 2 / Math.abs(dx / len) : Infinity, dy ? GK_H / 2 / Math.abs(dy / len) : Infinity);
    return `M ${p.x + (dx / len) * out} ${p.y + (dy / len) * out} L ${q.x - (dx / len) * out} ${q.y - (dy / len) * out}`;
  };
  const itemOf = (id: string) => m.items.find((i) => i.id === id);
  const valueOf = (id: string) => d.spheres[id]?.value ?? "";
  const label = GK_NODES.map((n) => `${n.label} ${valueOf(n.items[0]!)}${keyStages(itemOf(n.items[0]!), content).length ? `(${keyStages(itemOf(n.items[0]!), content).join("、")})` : ""}`).join("、");
  const hasWords = GK_NODES.some((n) => keyStages(itemOf(n.items[0]!), content).length > 0);
  return (
    <section class="card" aria-labelledby="gk-chart-title">
      <h2 id="gk-chart-title">チャート</h2>
      <svg class="gk-chart" viewBox={`0 0 ${GK_VIEW_W} ${GK_VIEW_H}`} role="img" aria-label={`遺伝子易経のチャート。${label}`}>
        <defs>
          {([["gk-core", "pearl", "venus"], ["gk-lw", "activation", "pearl"], ["gk-purpose", "activation", "venus"]] as const).map(([id, a, b]) => (
            <>
              <linearGradient key={id} id={id} x1="0" y1="0" x2="1" y2="1">
                <stop offset="50%" class={`gk-stop-${a}`} />
                <stop offset="50%" class={`gk-stop-${b}`} />
              </linearGradient>
              <linearGradient key={`${id}-line`} id={`${id}-line`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="50%" class={`gk-lstop-${a}`} />
                <stop offset="50%" class={`gk-lstop-${b}`} />
              </linearGradient>
            </>
          ))}
        </defs>
        {GK_EDGES.map((e) => <path key={`${e[0]}-${e[1]}`} d={edge(e)} class={`gk-edge gk-edge-${e[2]}`} />)}
        {GK_NODES.map((n) => {
          const item = itemOf(n.items[0]!);
          if (!item) return null;
          const { x, y } = center(n);
          const top = y - GK_H / 2, left = x - GK_W / 2;
          const words = keyStages(item, content);
          // 天職・コアは同じ配置でも、ラインの名前がそれぞれにあるので2行で出す
          const lines = n.items.map((id) => ({ id, name: sphereLineName(id, itemOf(id), content) })).filter((l) => l.name)
            .map((l) => (n.items.length > 1 ? `${itemOf(l.id)?.label ?? ""}「${l.name}」` : `「${l.name}」`));
          const two = lines.length > 1;
          const wordTop = two ? 87 : 81, wordGap = two ? 15 : 17;
          const name = n.items.map((id) => itemOf(id)?.label ?? id).join("・");
          const pick = () => setSelected(n.items[0]!);
          return (
            <g key={n.id} class={`gk-node gk-node-${n.path}${selected === n.items[0] ? " is-selected" : ""}`}
              {...(report ? {} : { role: "button", tabIndex: 0, "aria-label": `${name} ${valueOf(n.items[0]!)}`, "aria-pressed": selected === n.items[0], onClick: pick,
                onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } } })}>
              <rect x={left} y={top} width={GK_W} height={GK_H} rx={16} class="gk-circle" />
              <text x={x} y={top + (words.length ? 17 : 40)} class="gk-name">{n.label}</text>
              <text x={x} y={top + (words.length ? 39 : 72)} class="gk-num">{valueOf(n.items[0]!)}</text>
              {lines.map((l, i) => (
                <text key={l} x={x} y={top + (words.length ? (two ? 57 : 61) : 96) + i * 13} class="gk-line" style={{ fontSize: `${Math.min(two ? 10.5 : 12, 112 / l.length)}px` }}>{l}</text>
              ))}
              {words.map((w, i) => (
                <g key={i}>
                  <text x={left + 15} y={top + wordTop + i * wordGap} class={`gk-tag gk-tag-${i}`}>{GK_STAGES[i]}</text>
                  <text x={left + 25} y={top + wordTop + i * wordGap} class={`gk-word gk-word-${i}`} style={{ fontSize: `${wordSize(w)}px` }}>{w}</text>
                </g>
              ))}
            </g>
          );
        })}
      </svg>
      <p class="note chart-legend">
        数字は「鍵.ライン」です。{hasWords && <>「」の中は、そのスフィアでのラインの名前です。その下の言葉は、上から心の闇(闇)、天の才(才)、天の光(光)です。</>}<span class="gk-key gk-key-activation">変容活性化の道</span>、<span class="gk-key gk-key-venus">ヴィーナスの道</span>、<span class="gk-key gk-key-pearl">パールの道</span>を線で結んでいます。2色の枠は、2つの道に含まれるスフィアです(ライフワーク、目的、天職・コア)。天職とコアは同じ配置を、それぞれの道の視点で読みます。{!report && "スフィアを選ぶと、解説を表示します。"}
      </p>
      {!report && selected && <SelectionPanel module={m} itemId={selected} content={content} />}
    </section>
  );
}
