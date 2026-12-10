// SPDX-License-Identifier: AGPL-3.0-or-later
// 秘教占星術のタブ: 総合的な読み解き、チャートと支配星の説明、学ぶためのページ。
import { useState } from "preact/hooks";
import { SIGN_IDS, SIGNS } from "../../core/zodiac";
import { BODY_LABELS, CROSS_LABELS, RAY_NAMES, RULER_LABELS, type EsotericBody, type RulerScheme } from "../../modules/esoteric/data";
import { SCHEMES, TRIAD, type EsotericData } from "../../modules/esoteric/index";
import type { ContentMap } from "../content";
import { buildSynthesis, type SynthesisBlock } from "../esotericSynthesis";
import { Wheel } from "../charts/Wheel";
import { Explanation } from "../Explanation";
import { Lines } from "../Lines";
import { LEVELS, setLevel, useLevel } from "../readingLevel";

const GLYPH: Readonly<Record<EsotericBody, string>> = {
  sun: "太", moon: "月", mercury: "水", venus: "金", mars: "火", jupiter: "木", saturn: "土", uranus: "天", neptune: "海", pluto: "冥", earth: "地", vulcan: "ヴ",
};
const ARTICLE_COUNT = 8;
const SHORT = { asc: "ASC", sun: "太陽", moon: "月" } as const;

/** くわしさの切り替え。秘教占星術の文章全体に効く */
export function LevelSwitch() {
  const level = useLevel();
  return (
    <div class="level-switch">
      <p class="level-title" id="level-title">あなたに合う説明を選んでください</p>
      <div class="scheme-switch" role="group" aria-labelledby="level-title">
        {LEVELS.map((l) => (
          <button key={l.id} type="button" class="scheme-btn" aria-pressed={level === l.id} onClick={() => setLevel(l.id)}>{l.label}</button>
        ))}
      </div>
      <p class="note" aria-live="polite">{LEVELS.find((l) => l.id === level)!.note}</p>
    </div>
  );
}

const SCHEME_WHO: Readonly<Partial<Record<RulerScheme, string>>> = { orthodox: "一般の人", esoteric: "弟子・イニシエート" };
const SCHEME_TEXT: Readonly<Partial<Record<RulerScheme, string>>> = {
  orthodox: "ふだんの自分を動かす星です。性格や行動に表れます。西洋占星術で使う支配星とほぼ同じです。",
  esoteric: "魂を導く星です。自分のためだけでなく、人のために生きたいと思い始めると強く働きます。",
};

/** 2つの支配星が何かの説明。本人の ASC の支配星も示す */
function RulerGuide({ data, content }: { data: EsotericData; content: ContentMap }) {
  const asc = data.points.asc;
  const same = asc && asc.rulers.orthodox === asc.rulers.esoteric;
  const power = (s: RulerScheme): string => {
    if (!asc) return "";
    const text = content.get(`eso.planet.${asc.rulers[s]}`)?.phrases?.[s === "esoteric" ? "soulPower" : "everydayPower"]?.text;
    return text ? `${text}力` : "";
  };
  return (
    <div class="ruler-guide">
      <h3>支配星とは</h3>
      <Lines text="12の星座には、それぞれを受け持つ星があります。この星を「支配星」と呼びます。秘教占星術では、支配星が2種類あります。" />
      <div class="syn-row">
        {SCHEMES.map((s) => (
          <div key={s} class={s === "esoteric" ? "syn-block strong" : "syn-block box"}>
            <p class="syn-label">{RULER_LABELS[s]}（{SCHEME_WHO[s]}）</p>
            {asc && <p class="syn-catch">あなたの場合：{BODY_LABELS[asc.rulers[s]]}{power(s) && <small>{power(s)}</small>}</p>}
            <Lines text={SCHEME_TEXT[s]!} />
          </div>
        ))}
      </div>
      {same && <Lines text={`あなたのASCは${asc.position.sign}なので、どちらも${BODY_LABELS[asc.rulers.esoteric]}です。星は同じでも、力の使い道が変わります。`} />}
      <dl class="table ruler-who">
        <dt>一般の人</dt><dd>自分や家族の幸せを中心に生きている人</dd>
        <dt>弟子</dt><dd>魂に目覚め、人のために生きようとし始めた人</dd>
        <dt>イニシエート</dt><dd>大きな目覚めを経て、魂として生きる人</dd>
      </dl>
      <Lines text="どちらが当てはまるか迷ったら、両方を読み比べてみてください。" />
    </div>
  );
}

export function EsotericChart({ data, content }: { data: EsotericData; content: ContentMap }) {
  const [scheme, setScheme] = useState<RulerScheme>("esoteric");
  const [selected, setSelected] = useState<EsotericBody | null>(null);
  const ruler = data.points.asc?.rulers[scheme];
  const legend = !ruler
    ? ["生まれた場所がないため、牡羊座を左に置いています。"]
    : ruler === "vulcan"
      ? [`太い線がASCです。`, `${RULER_LABELS[scheme]}のヴァルカンは位置が分からないため、描いていません。`]
      : [`太い線がASCです。`, `枠で囲んだ星が、ASCの${RULER_LABELS[scheme]}（${BODY_LABELS[ruler]}）です。`];
  return (
    <section class="card" aria-labelledby="eso-chart-title">
      <h2 id="eso-chart-title">チャート</h2>
      <RulerGuide data={data} content={content} />
      <h3>あなたのチャート</h3>
      {data.points.asc && (
        <div class="scheme-switch" role="group" aria-label="支配星の種類">
          {SCHEMES.map((s) => (
            <button key={s} type="button" class="scheme-btn" aria-pressed={scheme === s} onClick={() => setScheme(s)}>{RULER_LABELS[s]}</button>
          ))}
        </div>
      )}
      <ChartWheel data={data} scheme={scheme} selected={selected} onSelect={setSelected} />
      <div class="note chart-legend"><Lines text={[...legend, "「地」は地球で、太陽の正反対に置いています。", "星を押すと、その星の説明が出ます。"]} /></div>
      {selected && <BodyPanel data={data} body={selected} content={content} />}
      <RulerTable data={data} scheme={scheme} />
    </section>
  );
}

export function EsotericSynthesisCard({ data, content }: { data: EsotericData; content: ContentMap }) {
  const level = useLevel();
  const sections = buildSynthesis(data, content, level);
  return (
    <section class="card synthesis-card" aria-labelledby="eso-synthesis-title">
      <h2 id="eso-synthesis-title">総合的な読み解き</h2>
      <LevelSwitch />
      {data.ascMissing && <p class="notice">出生地がないため、ASCとハウスは表示していません。出生地を入れると、魂の目的まで読めます。</p>}
      {sections.map((s) => (
        <section key={s.heading} class="synthesis-section">
          <h3>{s.heading}</h3>
          {rows(s.blocks).map((row, i) => row.length > 1
            ? <div key={i} class={`syn-row${row.length === 3 ? " three" : ""}`}>{row.map((b, j) => <Block key={j} block={b} />)}</div>
            : <Block key={i} block={row[0]!} />)}
        </section>
      ))}
    </section>
  );
}

/** 横に並べる枠をまとめる */
function rows(blocks: readonly SynthesisBlock[]): SynthesisBlock[][] {
  const out: SynthesisBlock[][] = [];
  for (const b of blocks) {
    const last = out[out.length - 1];
    if (b.row && last?.[0]?.row === b.row) last.push(b);
    else out.push([b]);
  }
  return out;
}

function Block({ block: b }: { block: SynthesisBlock }) {
  if (b.kind === "plain") return <Lines text={b.lines} />;
  if (b.kind === "questions") return <ol class="syn-questions">{b.lines.map((x, i) => <li key={i}>{x}</li>)}</ol>;
  return (
    <div class={`syn-block ${b.kind}`}>
      {b.label && <p class="syn-label">{b.label}</p>}
      {b.catch && <p class="syn-catch">{b.catch}</p>}
      {b.lines.length > 0 && <Lines text={b.lines} />}
    </div>
  );
}

function BodyPanel({ data, body, content }: { data: EsotericData; body: EsotericBody; content: ContentMap }) {
  const b = data.bodies[body];
  const pl = b.placement;
  return (
    <div class="body-panel" aria-live="polite">
      <h3>{BODY_LABELS[body]}</h3>
      <dl class="table">
        <dt>位置</dt><dd>{pl.status === "not_calculated" ? "位置算出対象外" : `${pl.position.sign} ${pl.position.degreeInSign.toFixed(2)}°${pl.house ? ` 第${pl.house}ハウス` : ""}${pl.status === "derived" ? "(象徴的位置)" : ""}`}</dd>
        <dt>光線</dt><dd>第{b.ray}光線({RAY_NAMES[b.ray]})</dd>
        <dt>区分</dt><dd>{b.sacred ? "聖なる惑星" : "聖ならざる惑星"}</dd>
        {SCHEMES.map((s) => <><dt>{RULER_LABELS[s]}</dt><dd>{b.rules[s].map((x) => SIGNS[SIGN_IDS.indexOf(x)]).join("・") || "なし"}</dd></>)}
      </dl>
      <Explanation keys={[`eso.planet.${body}`]} content={content} />
      <p><a href={`#esoteric/body_${body}`}>{BODY_LABELS[body]}のページで詳しく読む</a></p>
    </div>
  );
}

function RulerTable({ data, scheme }: { data: EsotericData; scheme: RulerScheme }) {
  return (
    <div class="table-scroll">
      <table>
        <caption class="sr-note">ASC・太陽・月の星座と2つの支配星</caption>
        <thead><tr><th>項目</th><th>星座</th>{SCHEMES.map((s) => <th key={s} aria-current={s === scheme ? "true" : undefined}>{RULER_LABELS[s]}</th>)}<th>十字</th></tr></thead>
        <tbody>
          {TRIAD.map((id) => {
            const p = data.points[id];
            if (!p) return null;
            return (
              <tr key={id}>
                <th scope="row">{SHORT[id]}</th>
                <td>{p.position.sign}</td>
                {SCHEMES.map((s) => <td key={s} class={s === scheme ? "current" : undefined}>{BODY_LABELS[p.rulers[s]]}(第{data.bodies[p.rulers[s]].ray}光線)</td>)}
                <td>{CROSS_LABELS[p.cross]}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function LearnLinks({ content }: { content: ContentMap }) {
  const title = (key: string, fallback: string) => content.get(key)?.title ?? fallback;
  return (
    <section class="card" aria-labelledby="eso-learn-title">
      <h2 id="eso-learn-title">秘教占星術を学ぶ</h2>
      <ol class="learn-list">
        {Array.from({ length: ARTICLE_COUNT }, (_, i) => i + 1).map((n) => <li key={n}><a href={`#esoteric/learn.article.${n}`}>{title(`eso.article.${n}`, `記事 ${n}`)}</a></li>)}
      </ol>
      <h3>12星座の秘教的な解説</h3>
      <ul class="sign-links">
        {SIGN_IDS.map((s, i) => <li key={s}><a href={`#esoteric/learn.sign.${s}`}>{SIGNS[i]}</a></li>)}
      </ul>
    </section>
  );
}

/** 出生チャート。共通の円形チャートに、支配星の強調と ASC への点線を重ねる */
function ChartWheel({ data, scheme, selected, onSelect }: { data: EsotericData; scheme: RulerScheme; selected: EsotericBody | null; onSelect: (b: EsotericBody) => void }) {
  const asc = data.points.asc;
  const ruler = asc ? asc.rulers[scheme] : null;
  const points = (Object.keys(data.bodies) as EsotericBody[]).flatMap((b) => {
    const p = data.bodies[b].placement;
    if (p.status === "not_calculated") return [];
    return [{ id: b, glyph: GLYPH[b], label: `${BODY_LABELS[b]}${b === ruler ? `(ASCの${RULER_LABELS[scheme]})` : ""}`, longitude: p.position.longitude, emphasized: b === ruler, derived: p.status === "derived" }];
  });
  return (
    <Wheel title={`秘教占星術の出生チャート。${asc ? `ASCは${asc.position.sign}。` : ""}${points.map((p) => BODY_LABELS[p.id as EsotericBody]).join("、")}`}
      points={points} cusps={data.houses.status === "calculated" ? data.houses.cusps : null} asc={asc?.position.longitude ?? null}
      linkFrom={ruler} selected={selected} onSelect={(id) => onSelect(id as EsotericBody)} />
  );
}
