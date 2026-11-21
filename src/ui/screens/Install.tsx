// SPDX-License-Identifier: AGPL-3.0-or-later
// ホーム画面に追加する方法(iPhone・Android・パソコン)。対応しているブラウザでは、ボタンからそのまま追加できる
import { useEffect, useState } from "preact/hooks";

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// 画面を開く前に届くことがあるため、読み込んだ時点で受け取っておく
let deferred: InstallPrompt | null = null;
if (typeof window !== "undefined") {
  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallPrompt;
  });
}

/** ホーム画面(アプリ)から開いているか */
export const isStandalone = (): boolean =>
  typeof window !== "undefined" && (matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

const device = (): "ios" | "android" | "pc" => {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "pc";
};

export function InstallScreen({ hasResult }: { hasResult: boolean }) {
  const [canPrompt, setCanPrompt] = useState(!!deferred);
  const [done, setDone] = useState(isStandalone);
  useEffect(() => {
    const on = () => setCanPrompt(!!deferred);
    const installed = () => setDone(true);
    addEventListener("beforeinstallprompt", on);
    addEventListener("appinstalled", installed);
    return () => {
      removeEventListener("beforeinstallprompt", on);
      removeEventListener("appinstalled", installed);
    };
  }, []);
  const mine = device();
  const install = async () => {
    const p = deferred;
    if (!p) return;
    await p.prompt();
    const c = await p.userChoice;
    deferred = null;
    setCanPrompt(false);
    if (c.outcome === "accepted") setDone(true);
  };

  return (
    <section class="install">
      <p><a href={hasResult ? "#overview" : "#"}>{hasResult ? "結果へ戻る" : "入力へ戻る"}</a></p>
      <h1 tabIndex={-1}>ホーム画面に追加する</h1>
      <div class="stack">
        <section class="card">
          {done ? (
            <>
              <p><strong>ホーム画面から開いています。</strong></p>
              <p>このまま、アプリのように使えます。</p>
            </>
          ) : (
            <>
              <p>スマホのホーム画面やパソコンに追加すると、アイコンから一度で開けて、アプリのように全画面で使えます。登録もログインも要りません。</p>
              {canPrompt && <div class="actions"><button type="button" class="btn primary" onClick={() => void install()}>ホーム画面に追加する</button></div>}
            </>
          )}
        </section>
        <Steps title="iPhone・iPad(Safari)" mine={mine === "ios"} steps={[
          "Safari でこのページを開きます。",
          "画面の下(iPad は上)にある共有ボタン(四角から上向きの矢印が出ているマーク)を押します。",
          "一覧を下へ動かし、「ホーム画面に追加」を押します。",
          "名前が「出生プロフィール」になっていることを確かめて、「追加」を押します。",
        ]} note="iPhone の Chrome でも、共有ボタンから「ホーム画面に追加」を選べます。" />
        <Steps title="Android(Chrome)" mine={mine === "android"} steps={[
          "Chrome でこのページを開きます。",
          "右上の「︙」を押します。",
          "「ホーム画面に追加」または「アプリをインストール」を押します。",
          "「インストール」または「追加」を押します。",
        ]} />
        <Steps title="パソコン(Chrome・Edge)" mine={mine === "pc"} steps={[
          "アドレス欄の右にある、インストールのボタン(画面と矢印のマーク)を押します。",
          "「インストール」を押すと、アプリとして別の窓で開けます。",
        ]} note="Mac の Safari では、「ファイル」メニューの「Dock に追加」で同じように使えます。" />
        <section class="card">
          <h2>大切なこと</h2>
          <p>「保存した人」は、開いた場所ごとに別々に保存されます。iPhone・iPad では、Safari で開いたときと、ホーム画面のアイコンから開いたときで、保存場所が別になります。Safari で保存した人は、ホーム画面から開いたときには出てきません。先にホーム画面に追加してから保存すると安心です。</p>
          <p>使うときは、インターネットにつながっている必要があります。入力した生年月日・時刻・出生地は、ホーム画面から開いたときも、サーバーへ送信しません。</p>
        </section>
      </div>
    </section>
  );
}

function Steps({ title, steps, note, mine }: { title: string; steps: string[]; note?: string; mine: boolean }) {
  return (
    <section class="card install-steps">
      <h2>{title}{mine && <span class="mine-tag">お使いの端末</span>}</h2>
      <ol>{steps.map((s) => <li key={s}>{s}</li>)}</ol>
      {note && <p class="note">{note}</p>}
    </section>
  );
}
