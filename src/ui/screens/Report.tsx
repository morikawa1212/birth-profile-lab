// SPDX-License-Identifier: AGPL-3.0-or-later
// 体系ごとのレポート。画面で読めて、ブラウザの印刷から PDF として保存できる形にする。
// PDF の作成は端末のブラウザが行う。サーバーへは何も送らない。
import { useEffect } from "preact/hooks";
import type { ModuleResult, ResultItem } from "../../core/types";
import type { CalcResult } from "../../engine/worker";
import type { GeneKeysData } from "../../modules/gene_keys/index";
import type { NumerologyData } from "../../modules/numerology/index";
import type { ContentMap, ContentRecord } from "../content";
import { birthRows, itemSummary, type BirthSummary } from "../copyText";
import { activationLines } from "../geneKeysLines";
import { itemReading } from "../itemReading";
import { contentHeading, GROUP_LABELS, MISSING_LABELS, MODULE_LABELS, MODULE_ORDER } from "../labels";
import { Lines } from "../Lines";
import { moduleSynthesis } from "../moduleSynthesis";
import { levelText, useLevel, type Level } from "../readingLevel";
import { NOT_OFFICIAL, OFFICIAL_URL } from "../site";
import { moduleSources } from "../Sources";
import { LevelSwitch, SynthesisCard } from "./Synthesis";
import { HouseNote, SettingsTable } from "./Results";
import type { WesternData } from "../../modules/western/index";
import type { EsotericData } from "../../modules/esoteric/index";
import { ExtLink } from "../ExtLink";
import { GeneKeysChart, VedicChart, WesternChart } from "../charts/ModuleCharts";
import { EsotericReportChart } from "./Esoteric";
import { GeneKeysGuide } from "../charts/GeneKeysGuide";

const SITE = "https://morikawatakashi.com/profile-lab/";

/** 項目の一覧の見出し。体系ごとに、何が並ぶかがわかる言葉にする */
const ITEMS_HEADING: Readonly<Record<string, string>> = {
  western: "天体と感受点の意味", vedic: "惑星と月の宿の意味", esoteric: "魂の方向性と支配星の意味", gene_keys: "あなたが持っている鍵", numerology: "数の意味",
};

/** 遺伝子易経は、スフィアの説明(「ライフワークとは」など)を先に、鍵の解説、スフィアでのラインの順に読む */
const GK_ORDER = [/^gk\.sphere\.[a-z_]+$/, /^gk\.key\./, /^gk\.sphere\.[a-z_]+\.line\./];
const ordered = (moduleId: string, keys: readonly string[]): string[] =>
  moduleId === "gene_keys" ? GK_ORDER.flatMap((re) => keys.filter((k) => re.test(k))) : [...keys];

const today = (): string => {
  const d = new Date();
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
};

export const canReport = (m: ModuleResult | undefined): boolean => !!m && m.status !== "unavailable";

export function ReportScreen({ result, moduleId, summary, personName, content }: { result: CalcResult; moduleId: string; summary: BirthSummary; personName: string; content: ContentMap }) {
  const m = MODULE_ORDER.includes(moduleId as never) ? result.modules[moduleId] : undefined;
  const label = m ? MODULE_LABELS[m.moduleId]! : "";
  useEffect(() => {
    if (!label) return;
    // 保存する PDF のファイル名は、ページの題名から付けられる。名前があれば名前を先頭にする
    const before = document.title;
    document.title = [personName.trim() || "出生プロフィール", label].join("_");
    return () => { document.title = before; };
  }, [label, personName]);
  if (!m) return <section><h1 tabIndex={-1}>レポートが見つかりません</h1><a href="#overview">概要へ戻る</a></section>;
  if (!canReport(m)) {
    return (
      <section>
        <h1 tabIndex={-1}>{label}のレポート</h1>
        <p class="notice">この体系の計算には{(m.missing ?? []).map((x) => MISSING_LABELS[x]).join("、")}が必要です。</p>
        <a href={`#${moduleId}`}>{label}へ戻る</a>
      </section>
    );
  }
  return (
    <div class="report-page">
      <div class="report-tools">
        <p><a href={`#${moduleId}`}>{label}の結果へ戻る</a></p>
        <LevelSwitch />
        <button type="button" class="btn primary report-print" onClick={() => print()}>PDFで保存する</button>
        <details class="report-howto">
          <summary>PDFの保存のしかた</summary>
          <p>「PDFで保存する」を押すと、印刷の画面が開きます。</p>
          <ul>
            <li>パソコン: 送り先(プリンター)で「PDFに保存」を選びます。</li>
            <li>iPhone・iPad: 印刷の画面の共有ボタンから「ファイルに保存」を選びます。</li>
            <li>Android: プリンターの選択で「PDF形式で保存」を選びます。</li>
          </ul>
          <p>印刷の画面が開かないときは、ブラウザのメニューの「印刷」からも保存できます。ホーム画面のアイコンから開いている場合は、ブラウザで開き直してお試しください。</p>
        </details>
      </div>
      <article class="report">
        <header class="report-cover">
          <p class="report-kind">出生プロフィール レポート</p>
          <h1 tabIndex={-1}>{label}</h1>
          {personName && <p class="report-person">{personName}</p>}
          <dl class="table">{birthRows(summary).map(([k, v]) => <><dt>{k}</dt><dd>{v}</dd></>)}<dt>作成日</dt><dd>{today()}</dd></dl>
          {coverNotes(m, result).map((n) => <p key={n} class="notice">{n}</p>)}
          <PlaceNote module={m} />
          {moduleId === "gene_keys" && <p class="notice">{NOT_OFFICIAL}公式サイト(日本語): <ExtLink href={OFFICIAL_URL}>{OFFICIAL_URL}</ExtLink></p>}
        </header>
        <ReportChart module={m} content={content} />
        <ReportBody module={m} content={content} />
        <section class="report-section">
          <h2>{moduleSources(moduleId, content).length ? "計算の方法と出典" : "計算の方法"}</h2>
          <SettingsTable module={m} />
          <ReportSources moduleId={moduleId} content={content} />
          <p class="note">このレポートは、出生プロフィール({SITE})で作成しました。</p>
        </section>
      </article>
    </div>
  );
}

/** 表紙のあとに置くチャート。数秘術にはチャートがない */
function ReportChart({ module: m, content }: { module: ModuleResult; content: ContentMap }) {
  if (!m.data) return null;
  const chart = m.moduleId === "western" ? <WesternChart module={m} content={content} report />
    : m.moduleId === "vedic" ? <VedicChart module={m} content={content} report />
    : m.moduleId === "esoteric" ? <EsotericReportChart data={m.data as EsotericData} />
    : m.moduleId === "gene_keys" ? <GeneKeysChart module={m} content={content} report />
    : null;
  return chart && <section class={`report-section report-chart report-chart-${m.moduleId}`}>{chart}</section>;
}

function ReportBody({ module: m, content }: { module: ModuleResult; content: ContentMap }) {
  const level = useLevel();
  const groups = new Map<string, ResultItem[]>();
  for (const i of m.items) groups.set(i.group ?? "", [...(groups.get(i.group ?? "") ?? []), i]);
  // 同じ解説(同じ星座など)は最初の1回だけ全文を載せ、2回目からはどこにあるかを示す
  const first = new Map<string, string>();
  return (
    <>
      {m.moduleId !== "gene_keys" && moduleSynthesis(m, content, level).length > 0 && (
        <section class="report-section">
          <SynthesisCard id={`report-${m.moduleId}`} build={(l) => moduleSynthesis(m, content, l)} showSwitch={false} />
        </section>
      )}
      {m.moduleId === "gene_keys" && m.data ? <GeneKeysGuide content={content} report /> : null}
      {m.moduleId === "gene_keys" && m.data ? <GeneKeysSummary module={m} content={content} /> : null}
      {m.moduleId === "numerology" && m.data ? <NumerologyTrace data={m.data as NumerologyData} /> : null}
      <section class="report-section">
        <h2>{ITEMS_HEADING[m.moduleId]}</h2>
        {[...groups].map(([g, items]) => (
          <section key={g} class="report-group">
            {GROUP_LABELS[g] && <h3 class="report-group-title">{GROUP_LABELS[g]}</h3>}
            {items.map((item) => <ReportItem key={item.id} moduleId={m.moduleId} item={item} content={content} level={level} first={first} />)}
          </section>
        ))}
      </section>
    </>
  );
}

function ReportItem({ moduleId, item, content, level, first }: { moduleId: string; item: ResultItem; content: ContentMap; level: Level; first: Map<string, string> }) {
  const summary = itemSummary(moduleId, item, content);
  const reading = itemReading(item, content, level);
  const keys = ordered(moduleId, [...new Set(item.contentKeys)]).filter((k) => content.get(k)?.body);
  return (
    <section class="report-item">
      <h4 class="report-item-title"><span>{item.label}</span> <strong>{item.display}</strong></h4>
      {summary && <p class="report-summary">{summary}</p>}
      {reading.length > 0 && <div class="report-reading"><p class="report-label">あなたの場合</p><Lines text={reading} /></div>}
      {keys.map((k) => {
        const seen = first.get(k);
        if (seen) return <p key={k} class="note report-ref">{content.get(k)!.title ?? contentHeading(k)}の説明は、「{seen}」の項にあります。</p>;
        first.set(k, item.label);
        return <ReportRecord key={k} contentKey={k} record={content.get(k)!} level={level} />;
      })}
    </section>
  );
}

function ReportRecord({ contentKey, record: r, level }: { contentKey: string; record: ContentRecord; level: Level }) {
  const short = levelText(r, level);
  const byLine = !contentKey.startsWith("gk.");
  const text = (t: string) => t.split(/\n{2,}/).map((p, i) => (byLine ? <Lines key={i} text={p} /> : <p key={i}>{p}</p>));
  return (
    <div class="report-record">
      <h5>{r.title ?? contentHeading(contentKey)}</h5>
      {short && <Lines text={short} />}
      {short && r.body && <p class="report-label">くわしい解説</p>}
      {r.body && text(r.body)}
      {r.attributes?.length ? <dl class="table">{r.attributes.map((a) => <><dt>{a.name}</dt><dd>{a.value}</dd></>)}</dl> : null}
      {r.sections?.map((x) => <div key={x.heading}><p class="report-label">{x.heading}</p>{text(x.body)}</div>)}
      {r.questions?.length ? <><p class="report-label">観照の問い</p><ul>{r.questions.map((q, i) => <li key={i}>{q}</li>)}</ul></> : null}
    </div>
  );
}

/** 遺伝子易経の最初のページ: 鍵の一覧と、活性化の道のライン */
function GeneKeysSummary({ module: m, content }: { module: ModuleResult; content: ContentMap }) {
  const lines = activationLines(m.data as GeneKeysData);
  const pair = lines ? content.get(`gk.profile.pair.${lines.conscious}_${lines.unconscious}`) : undefined;
  const line = (n: number) => content.get(`gk.profile.line.${n}`);
  return (
    <section class="report-section">
      <h2>鍵の一覧</h2>
      <div class="table-scroll">
        <table>
          <thead><tr><th>スフィア</th><th>鍵.ライン</th><th>心の闇 → 天の才 → 天の光</th></tr></thead>
          <tbody>
            {m.items.map((i) => <tr key={i.id}><th>{i.label}</th><td>{i.display}</td><td>{itemSummary(m.moduleId, i, content) ?? ""}</td></tr>)}
          </tbody>
        </table>
      </div>
      {lines && (
        <>
          <h3>活性化の道のライン: {lines.pair}{pair?.title ? `(${pair.title})` : ""}</h3>
          {pair?.body && <p>{pair.body}</p>}
          {([["意識的な性質(ライフワーク・進化)", lines.conscious], ["無意識的・身体的な性質(輝き・目的)", lines.unconscious]] as const).map(([role, n]) => (
            <div key={role} class="report-record">
              <h4 class="report-record-title">{role}: 第{n}ライン{line(n)?.title ? ` ${line(n)!.title}` : ""}</h4>
              {line(n)?.summary && <p>{line(n)!.summary}</p>}
              {line(n)?.body && <p>{line(n)!.body}</p>}
            </div>
          ))}
        </>
      )}
    </section>
  );
}

function NumerologyTrace({ data }: { data: NumerologyData }) {
  const t = (x: readonly number[]) => x.join(" → ");
  return (
    <section class="report-part report-keep">
      <h2>計算の過程</h2>
      <dl class="table">
        <dt>ライフパス</dt><dd>{data.digits.join(" + ")} = {t(data.sumTrace)}</dd>
        <dt>誕生数</dt><dd>{t(data.birthdayTrace)}</dd>
      </dl>
    </section>
  );
}

/** 表紙の注意。時刻とタイムゾーンの注意は同じ文が重ならないようにし、生年月日だけで計算する数秘術には出さない */
function coverNotes(m: ModuleResult, result: CalcResult): string[] {
  if (m.moduleId === "numerology") return [];
  const provisional = m.status !== "provisional" ? "" : result.birth.timeAccuracy === "unknown" ? "出生時刻が不明のため、0時0分として計算しています。" : "おおよその時刻による仮計算です。";
  return [...new Set([provisional, ...result.birth.notes].filter(Boolean))];
}

/** 日本語を含む URL は、符号のままでは読めないので、文字に戻して載せる */
function readableUrl(url: string): string {
  try {
    return decodeURI(url);
  } catch {
    return url;
  }
}

/** 出生地がないために保留した配置。結果の画面と同じ注意を表紙に載せる */
function PlaceNote({ module: m }: { module: ModuleResult }) {
  if (!m.data) return null;
  if (m.moduleId === "western") return <HouseNote data={m.data as WesternData} />;
  if (m.moduleId === "vedic" && !m.items.some((i) => i.id === "lagna")) return <p class="notice">出生地がないため、ラグナと室は保留しています。</p>;
  if (m.moduleId === "esoteric" && (m.data as EsotericData).ascMissing) return <p class="notice">出生地がないため、ASCとハウスは表示していません。</p>;
  return null;
}

/** 印刷したときにも読めるよう、リンクではなく本の名前と URL を文字で載せる */
function ReportSources({ moduleId, content }: { moduleId: string; content: ContentMap }) {
  const sources = moduleSources(moduleId, content);
  if (!sources.length) return null;
  return (
    <>
      <h3>原典・書籍</h3>
      <ul class="report-sources">
        {sources.map((s, i) => <li key={i}>{s.title}{s.author ? ` ${s.author}` : ""}{s.page ? ` ${s.page}` : ""}{s.url && /^https:\/\//.test(s.url) ? ` ${readableUrl(s.url)}` : ""}</li>)}
      </ul>
    </>
  );
}
