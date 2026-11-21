// SPDX-License-Identifier: AGPL-3.0-or-later
import type { CalcResult } from "../../engine/worker";
import type { ContentMap } from "../content";
import { MiniMarkdown } from "../MiniMarkdown";
import { MODULE_LABELS, MODULE_ORDER } from "../labels";
import { BUILD_VERSION, HP_URL, NOT_OFFICIAL, OFFICIAL_URL, SOURCE_URL } from "../site";
import { SettingsTable } from "./Results";
import { ExtLink } from "../ExtLink";

export function AboutScreen({ hasResult, result, content }: { hasResult: boolean; result: CalcResult | null; content: ContentMap }) {
  const about = content.get("site.about")?.body;
  return (
    <section>
      <p><a href={hasResult ? "#overview" : "#"}>{hasResult ? "結果へ戻る" : "入力へ戻る"}</a></p>
      <h1 tabIndex={-1}>このサイトについて</h1>
      {about && <article class="about-article"><MiniMarkdown text={about} /></article>}
      <div class="stack">
        <section class="card">
          <h2>出生情報の扱い</h2>
          <p>計算はすべて、お使いの端末のブラウザの中で行います。生年月日、時刻、出生地はサーバーへ送信せず、記録もしません。このアプリの画面にはアクセス解析を入れていません。ページを読み込み直しても結果に戻れるよう、表示中の結果の入力は、このタブを開いている間だけブラウザの中に置きます。タブを閉じるか「入力をやり直す」を押すと消えます。「入力情報をこの端末に保存する」にチェックを入れて名前を付けた場合だけ、端末に保存します。保存した人は、入力画面の「保存した人」からいつでも消せます。コピーボタンでコピーした内容には生年月日・時刻・出生地が含まれますが、貼り付けるまで端末の外へは出ません。</p>
        </section>
        <section class="card">
          <h2>ホーム画面に追加する</h2>
          <p>スマホのホーム画面やパソコンに追加すると、アイコンから一度で開けて、アプリのように使えます。<a href="#install">追加する方法を見る</a></p>
        </section>
        <section class="card">
          <h2>遺伝子易経について</h2>
          <p>{NOT_OFFICIAL}<ExtLink href={OFFICIAL_URL}>公式サイト(日本語)</ExtLink>をご覧ください。Gene Keys は Gene Keys Publishing Ltd. の登録商標です。</p>
        </section>
        <section class="card">
          <h2>結果が他のサイトや体系と異なる理由</h2>
          <ul>
            <li>西洋占星術はトロピカル、インド占星術はサイデリアルの黄道帯を使うため、同じ天体でも星座が変わることがあります。</li>
            <li>ハウスの分け方、アヤナムサ、ノードの種類、オーブなどの方式によって結果が変わります。</li>
            <li>出生時刻が数分違うだけで、月に関わる項目や ASC が変わることがあります。</li>
            <li>数秘術には複数の計算方式があります。</li>
            <li>複数の体系は同じ出生情報を使うため、結果の一致を独立した検査の一致として扱うことはできません。</li>
          </ul>
        </section>
        <section class="card">
          <h2>採用している方法</h2>
          {result ? MODULE_ORDER.map((id) => (
            <details key={id}><summary>{MODULE_LABELS[id]}</summary><SettingsTable module={result.modules[id]!} /></details>
          )) : <p>結果の画面で、体系ごとの計算方法を確認できます。</p>}
        </section>
        <section class="card">
          <h2>ソースコードとライセンス</h2>
          <p>このアプリは GNU AGPL v3 以降で公開します。{SOURCE_URL ? <ExtLink href={SOURCE_URL}>ソースコードを見る</ExtLink> : "ソースコードは公開準備中です。"}</p>
          <ul>
            <li><ExtLink href="LICENSE.txt">ライセンス全文</ExtLink></li>
            <li><ExtLink href="THIRD_PARTY_NOTICES.txt">第三者の依存物</ExtLink></li>
            <li><ExtLink href="data/ATTRIBUTION.txt">地名・時刻データの出典</ExtLink></li>
          </ul>
          <p>Swiss Ephemeris © Astrodienst AG。地名データ: GeoNames(CC BY 4.0)。「全国地方公共団体コード」(総務省)を加工して作成。版: {BUILD_VERSION}</p>
        </section>
        <section class="card">
          <h2>運営</h2>
          <p><ExtLink href={HP_URL}>森川尭史のHP</ExtLink></p>
        </section>
      </div>
    </section>
  );
}
