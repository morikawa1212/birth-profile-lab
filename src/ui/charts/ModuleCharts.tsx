// SPDX-License-Identifier: AGPL-3.0-or-later
// 西洋占星術・インド占星術・遺伝子易経のチャート。天体や配置を選ぶと、その場に解説を出す。
import { useEffect, useRef, useState } from "preact/hooks";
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
 * 遺伝子易経のチャート。スフィアの配置とつながりは一般的なホロジェネティック・プロファイルの並び(円の形)に合わせ、
 * 図の見た目(色・形・装飾)はこのサイト独自にする。コアと天職は同じ配置なので1つの円で示す。
 * 円の横には、その鍵の心の闇・天の才・天の光と、そのスフィアでのラインの名前を並べる。
 */
/** 2つの道に含まれるスフィアは、両方の色で塗る */
type GkPath = "activation" | "venus" | "pearl" | "core" | "lw" | "purpose";
/** 円の中心を (0, 0) とした位置。side は言葉を置く側、dy は言葉のかたまりを上下にずらす量 */
const GK_NODES: readonly { id: string; items: readonly string[]; label: string; x: number; y: number; path: GkPath; side: "left" | "right"; dy?: number }[] = [
  { id: "lifes_work", items: ["lifes_work"], label: "ライフワーク", x: 0, y: -300, path: "lw", side: "left" },
  { id: "pearl", items: ["pearl"], label: "パール", x: 0, y: -150, path: "pearl", side: "right" },
  { id: "vocation", items: ["vocation", "core"], label: "天職・コア", x: -130, y: -72, path: "core", side: "left", dy: -18 },
  { id: "culture", items: ["culture"], label: "文化", x: 130, y: -72, path: "pearl", side: "right", dy: -12 },
  { id: "radiance", items: ["radiance"], label: "輝き", x: -300, y: 0, path: "activation", side: "left" },
  { id: "sq", items: ["sq"], label: "SQ", x: 0, y: 0, path: "venus", side: "left" },
  { id: "evolution", items: ["evolution"], label: "進化", x: 300, y: 0, path: "activation", side: "right" },
  { id: "iq", items: ["iq"], label: "IQ", x: -130, y: 84, path: "venus", side: "left" },
  { id: "eq", items: ["eq"], label: "EQ", x: 130, y: 84, path: "venus", side: "right" },
  { id: "attraction", items: ["attraction"], label: "引き寄せ", x: 0, y: 160, path: "venus", side: "right" },
  { id: "purpose", items: ["purpose"], label: "目的", x: 0, y: 300, path: "purpose", side: "right" },
];
const GK_EDGES: readonly [string, string, "activation" | "venus" | "pearl"][] = [
  ["lifes_work", "evolution", "activation"], ["radiance", "evolution", "activation"], ["radiance", "purpose", "activation"],
  ["purpose", "attraction", "venus"], ["attraction", "iq", "venus"], ["iq", "eq", "venus"], ["eq", "sq", "venus"], ["sq", "vocation", "venus"],
  ["vocation", "culture", "pearl"], ["culture", "pearl", "pearl"], ["pearl", "vocation", "pearl"],
  ["lifes_work", "vocation", "pearl"], ["lifes_work", "pearl", "pearl"], ["lifes_work", "culture", "pearl"],
];
/** 円の半径、円と言葉のすき間、言葉の欄の幅、行の高さ */
const GK_R = 34, GK_GAP = 8, GK_TEXT_W = 128, GK_LH = 19;
const GK_VIEW = { x: -482, y: -346, w: 964, h: 692 };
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

/** 言葉の欄の幅(「闇・才・光」の印のぶんを除く)に収まる文字の大きさ */
const wordSize = (word: string): number => Math.min(15, (GK_TEXT_W - 18) / word.length);

export function GeneKeysChart({ module: m, content, report = false }: { module: ModuleResult; content: ContentMap; report?: boolean }) {
  const d = m.data as GeneKeysData;
  const [selected, setSelected] = useState<string | null>(null);
  // スマホでは図を横にずらして見る。最初は真ん中を見せる
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroller.current;
    if (el && el.scrollWidth > el.clientWidth) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, []);
  const at = new Map(GK_NODES.map((n) => [n.id, n]));
  // 線は円の縁で止め、円の中の文字にかからないようにする
  const edge = (a: string, b: string) => {
    const p = at.get(a)!, q = at.get(b)!;
    const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy);
    return { x1: p.x + (dx / len) * GK_R, y1: p.y + (dy / len) * GK_R, x2: q.x - (dx / len) * GK_R, y2: q.y - (dy / len) * GK_R };
  };
  const itemOf = (id: string) => m.items.find((i) => i.id === id);
  const valueOf = (id: string) => d.spheres[id]?.value ?? "";
  const label = GK_NODES.map((n) => `${n.label} ${valueOf(n.items[0]!)}${keyStages(itemOf(n.items[0]!), content).length ? `(${keyStages(itemOf(n.items[0]!), content).join("、")})` : ""}`).join("、");
  const hasWords = GK_NODES.some((n) => keyStages(itemOf(n.items[0]!), content).length > 0);
  const svg = (
    <svg class="gk-chart" viewBox={`${GK_VIEW.x} ${GK_VIEW.y} ${GK_VIEW.w} ${GK_VIEW.h}`} role="img" aria-label={`遺伝子易経のチャート。${label}`}>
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
      <circle cx={0} cy={0} r={300} class="gk-ring" />
      {GK_EDGES.map(([a, b, path]) => <line key={`${a}-${b}`} {...edge(a, b)} class={`gk-edge gk-edge-${path}`} />)}
      {GK_NODES.map((n) => {
        const item = itemOf(n.items[0]!);
        if (!item) return null;
        const words = keyStages(item, content);
        // 天職・コアは同じ配置でも、ラインの名前がそれぞれにあるので2行で出す
        const lines = n.items.map((id) => ({ id, name: sphereLineName(id, itemOf(id), content) })).filter((l) => l.name)
          .map((l) => (n.items.length > 1 ? `${itemOf(l.id)?.label ?? ""}「${l.name}」` : `「${l.name}」`));
        const rows = words.length + lines.length;
        const top = n.y + (n.dy ?? 0) - ((rows - 1) * GK_LH) / 2;
        const tx = n.side === "left" ? n.x - GK_R - GK_GAP : n.x + GK_R + GK_GAP;
        const name = n.items.map((id) => itemOf(id)?.label ?? id).join("・");
        const pick = () => setSelected(n.items[0]!);
        return (
          <g key={n.id} class={`gk-node gk-node-${n.path}${selected === n.items[0] ? " is-selected" : ""}`}
            {...(report ? {} : { role: "button", tabIndex: 0, "aria-label": `${name} ${valueOf(n.items[0]!)}`, "aria-pressed": selected === n.items[0], onClick: pick,
              onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } } })}>
            {/* 円の横の言葉を押しても選べるよう、円と言葉をまとめた見えない受け皿を置く */}
            {rows > 0 && !report && (() => {
              const x1 = n.side === "left" ? tx - GK_TEXT_W : n.x - GK_R, x2 = n.side === "left" ? n.x + GK_R : tx + GK_TEXT_W;
              const y1 = Math.min(n.y - GK_R, top - GK_LH / 2), y2 = Math.max(n.y + GK_R, top + (rows - 0.5) * GK_LH);
              return <rect x={x1} y={y1} width={x2 - x1} height={y2 - y1} class="gk-hit" />;
            })()}
            <circle cx={n.x} cy={n.y} r={GK_R} class="gk-circle" />
            <text x={n.x} y={n.y - 11} class="gk-name" style={{ fontSize: `${Math.min(10.5, 56 / n.label.length)}px` }}>{n.label}</text>
            <text x={n.x} y={n.y + 9} class="gk-num">{valueOf(n.items[0]!)}</text>
            {rows > 0 && (
              <g class={`gk-side gk-side-${n.side}`}>
                {words.map((w, i) => (
                  // 「闇・才・光」の印は円の側に置き、左右どちらでも縦にそろえる
                  <g key={i}>
                    <text x={n.side === "left" ? tx - 6 : tx + 6} y={top + i * GK_LH} class="gk-tag">{GK_STAGES[i]}</text>
                    <text x={n.side === "left" ? tx - 17 : tx + 17} y={top + i * GK_LH} class={`gk-word gk-word-${i}`} style={{ fontSize: `${wordSize(w)}px` }}>{w}</text>
                  </g>
                ))}
                {lines.map((l, i) => (
                  <text key={l} x={tx} y={top + (words.length + i) * GK_LH} class="gk-line" style={{ fontSize: `${Math.min(13.5, GK_TEXT_W / l.length)}px` }}>{l}</text>
                ))}
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
  return (
    <section class="card" aria-labelledby="gk-chart-title">
      <h2 id="gk-chart-title">チャート</h2>
      {!report && <p class="note gk-scroll-hint">図は横にずらして見られます。</p>}
      {report ? svg : <div class="gk-scroll" ref={scroller}>{svg}</div>}
      <p class="note chart-legend">
        数字は「鍵.ライン」です。{hasWords && <>円の横の言葉は、上から心の闇(闇)、天の才(才)、天の光(光)と、そのスフィアでのラインの名前です。</>}<span class="gk-key gk-key-activation">変容活性化の道</span>、<span class="gk-key gk-key-venus">ヴィーナスの道</span>、<span class="gk-key gk-key-pearl">パールの道</span>を線で結んでいます。2色の円は、2つの道に含まれるスフィアです(ライフワーク、目的、天職・コア)。天職とコアは同じ配置を、それぞれの道の視点で読みます。{!report && "スフィアを選ぶと、解説を表示します。"}
      </p>
      {!report && selected && <SelectionPanel module={m} itemId={selected} content={content} />}
    </section>
  );
}
