// SPDX-License-Identifier: AGPL-3.0-or-later
import type { ComponentChildren } from "preact";
import type { ResultItem } from "../../core/types";
import type { CalcResult } from "../../engine/worker";
import type { ContentMap, ContentRecord } from "../content";
import { contentHeading, MODULE_LABELS } from "../labels";
import { DICTIONARY_URL, INQUIRY_URL, SESSION_URL } from "../site";
import { OfficialNote, SettingsTable } from "./Results";
import { CopyButton } from "../CopyButton";
import { itemText } from "../copyText";
import { ExtLink } from "../ExtLink";
import { Lines } from "../Lines";
import { levelText, useLevel } from "../readingLevel";
import { LevelSwitch } from "./Synthesis";
import { itemReading } from "../itemReading";
import { buildSphereContemplationPrompt } from "../prompts";

// スフィア別のラインは解説がある場合だけ表示する
const OPTIONAL_KEY = /^gk\.sphere\.[a-z_]+\.line\.\d$/;

export function DetailScreen({ result, moduleId, itemId, content }: { result: CalcResult; moduleId: string; itemId: string; content: ContentMap }) {
  const m = Object.hasOwn(result.modules, moduleId) ? result.modules[moduleId] : undefined;
  // 秘教占星術の学ぶページ(記事と12星座)。計算結果とは別の読みもの
  const learn = moduleId === "esoteric" ? /^learn\.(article\.\d+|sign\.[a-z]+)$/.exec(itemId)?.[1] : undefined;
  if (learn) {
    const key = `eso.${learn}`;
    const record = content.get(key);
    return (
      <section>
        <p><a href="#esoteric">{MODULE_LABELS[moduleId]}へ戻る</a></p>
        <h1 tabIndex={-1}>{record?.title ?? contentHeading(key)}</h1>
        <div class="stack">{record?.levels && <LevelSwitch />}<ContentSection contentKey={key} record={record} /></div>
      </section>
    );
  }
  const item = m?.items.find((i) => i.id === itemId);
  if (!m || !item) {
    return <section><h1 tabIndex={-1}>項目が見つかりません</h1><a href="#overview">概要へ戻る</a></section>;
  }
  return (
    <section>
      <p><a href={`#${moduleId}`}>{MODULE_LABELS[moduleId]}へ戻る</a></p>
      <h1 tabIndex={-1}>{item.label}</h1>
      <p class="result-value">{item.display}</p>
      {m.status === "provisional" && <p class="notice">{result.birth.timeAccuracy === "unknown" ? "出生時刻が不明のため、0時0分として計算しています。" : "おおよその時刻による仮計算です。"}</p>}
      {moduleId === "gene_keys" && <OfficialNote />}
      {moduleId === "gene_keys" && (
        <div class="contemplate">
          <CopyButton label={`${item.label}について観照する`} doneMessage="プロンプトと解説をコピーしました。AIに貼り付けてください。" text={() => buildSphereContemplationPrompt(item.label, itemText(m.moduleId, item, content))} />
          <p class="note">AIが質問をしながら、このスフィアの観照に寄り添うプロンプトをコピーします。生年月日などの出生情報は含みません。貼り付けた内容は、貼り付け先のサービスへ送られます。</p>
        </div>
      )}
      <div class="stack">
        {moduleId !== "gene_keys" && <LevelSwitch />}
        <ItemReading item={item} content={content} />
        {item.contentKeys.filter((key) => content.has(key) || !OPTIONAL_KEY.test(key)).map((key) => <ContentSection key={key} contentKey={key} record={content.get(key)} />)}
        <details class="card">
          <summary>計算条件</summary>
          <SettingsTable module={m} />
        </details>
        <section class="card">
          <h2>さらに深めるには</h2>
          <p>知ったことを現実の変化につなげたい方に、個別コーチングで伴走します。</p>
          <p><ExtLink href={SESSION_URL}>個別コーチングについて見る</ExtLink> ／ <ExtLink href={INQUIRY_URL}>お問い合わせ</ExtLink></p>
        </section>
      </div>
    </section>
  );
}

/** その人の配置に合わせた短い読み解き */
function ItemReading({ item, content }: { item: ResultItem; content: ContentMap }) {
  const lines = itemReading(item, content, useLevel());
  if (!lines.length) return null;
  return <section class="card"><h2>あなたの場合</h2><Lines text={lines} /></section>;
}

function ContentSection({ contentKey, record }: { contentKey: string; record: ContentRecord | undefined }) {
  const level = useLevel();
  const short = levelText(record, level);
  const byLine = !contentKey.startsWith("gk.");
  const text = (t: string) => t.split(/\n{2,}/).map((p, i) => (byLine ? <Lines key={i} text={p} /> : <p key={i}>{p}</p>));
  const keyNumber = /^gk\.key\.(\d+)$/.exec(contentKey)?.[1];
  return (
    <section class="card" data-content-key={contentKey}>
      <h2>{record?.title ?? contentHeading(contentKey)}</h2>
      {record?.review === "draft" && <p class="draft-tag">確認中の下書き</p>}
      {short ? <Lines text={short} /> : record?.body ? text(record.body) : <p class="pending">解説準備中</p>}
      <More wrap={!!short}>
      {short && record?.body ? text(record.body) : null}
      {record?.attributes?.length ? (
        <>
          <dl class="table">{record.attributes.map((a) => <><dt>{a.name}</dt><dd>{a.value}</dd></>)}</dl>
          <p class="note">出典: {[...new Set(record.attributes.map((a) => a.source))].join("、")}</p>
        </>
      ) : null}
      {record?.sections?.map((x) => (
        <>
          <h3>{x.heading}</h3>
          {text(x.body)}
        </>
      ))}
      {record?.questions?.length ? (
        <>
          <h3>観照の問い</h3>
          <ul>{record.questions.map((q, i) => <li key={i}>{q}</li>)}</ul>
        </>
      ) : null}
      </More>
      {keyNumber && <p><ExtLink href={DICTIONARY_URL(Number(keyNumber))}>第{keyNumber}の鍵を64卦辞典で読む</ExtLink></p>}
    </section>
  );
}

/** やさしい文章を出しているときは、元の長い解説を折りたたんでおく */
function More({ wrap, children }: { wrap: boolean; children: ComponentChildren }) {
  return wrap ? <details class="item-more"><summary>もっと詳しく読む</summary>{children}</details> : <>{children}</>;
}
