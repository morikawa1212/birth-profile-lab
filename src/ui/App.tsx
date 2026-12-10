// SPDX-License-Identifier: AGPL-3.0-or-later
import { useEffect, useRef, useState } from "preact/hooks";
import type { CalcResult } from "../engine/worker";
import type { BirthDraft, Confirmation } from "../time/resolve";
import { call, UserError } from "./client";
import { loadContent, type ContentMap } from "./content";
import { AboutScreen } from "./screens/About";
import { ConfirmScreen } from "./screens/Confirm";
import { DetailScreen } from "./screens/Detail";
import { fromSaved, InputScreen, type InputState } from "./screens/Input";
import { GlanceScreen } from "./glance/Glance";
import { InstallScreen } from "./screens/Install";
import { ResultsScreen } from "./screens/Results";
import { BUILD_VERSION, HP_URL, SOURCE_URL } from "./site";
import { ExtLink } from "./ExtLink";
import { clearSession, MAX_PEOPLE, readPeople, readSession, removePerson, savePerson, writeSession, type SavedPerson } from "./storage";

export const todayLocal = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
/** 計算したあとに最初に出る画面 */
const isGlance = (route: string | undefined): boolean => !route || route === "glance";
const useHash = (): string => {
  const [hash, setHash] = useState(location.hash.slice(1));
  useEffect(() => {
    const on = () => setHash(location.hash.slice(1));
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return hash;
};

export function App() {
  const hash = useHash();
  const [stage, setStage] = useState<"input" | "confirm">("input");
  const [draft, setDraft] = useState<BirthDraft | null>(null);
  const [inputState, setInputState] = useState<InputState | null>(null);
  const [placeLabel, setPlaceLabel] = useState("");
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [result, setResult] = useState<CalcResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [content, setContent] = useState<ContentMap>(new Map());
  const [people, setPeople] = useState<SavedPerson[]>(readPeople);
  /** 計算したあとに保存するときの名前 */
  const [saveName, setSaveName] = useState<string | null>(null);
  /** 表示中の結果の名前(保存した人のとき) */
  const [personName, setPersonName] = useState("");
  /** 読み込み直したあと、前の結果を計算し直している間 */
  const [restoring, setRestoring] = useState(() => !!readSession());
  const main = useRef<HTMLElement>(null);
  useEffect(() => void loadContent().then(setContent), []);

  const [route, itemId] = hash.split("/");
  const view = route === "about" ? "about" : route === "install" ? "install" : result ? (itemId ? "detail" : "results") : restoring ? "restoring" : stage;
  const viewKey = `${view}:${hash}`;
  useEffect(() => {
    // 画面が切り替わったら見出しへ移動し、読み上げと位置を揃える
    scrollTo(0, 0);
    main.current?.querySelector<HTMLElement>("h1")?.focus();
  }, [viewKey]);

  const guarded = async (work: () => Promise<void>) => {
    setError("");
    setBusy(true);
    try {
      await work();
    } catch (e) {
      setError(e instanceof UserError ? e.message : "処理を続けられませんでした。ページを読み込み直してください。");
    } finally {
      setBusy(false);
    }
  };
  /** 結果を表示し、読み込み直しても戻れるよう、このタブの中に入力を置く */
  const show = (r: CalcResult, d: BirthDraft, label: string, name: string) => {
    setDraft(d);
    setPlaceLabel(label);
    setPersonName(name);
    setResult(r);
    writeSession({ draft: d, placeLabel: label, name });
  };
  useEffect(() => {
    // ページを読み込み直したときは、同じ入力で計算し直して、見ていた画面に戻る
    const s = readSession();
    if (!s) return;
    void (async () => {
      try {
        const r = await call("calculate", s.draft, todayLocal());
        setInputState(fromSaved(s.draft, s.placeLabel, s.name));
        show(r, s.draft, s.placeLabel, s.name);
        if (!location.hash) location.hash = "glance";
      } catch {
        clearSession();
      } finally {
        setRestoring(false);
      }
    })();
  }, []);
  const submitInput = (d: BirthDraft, label: string, state: InputState, name: string | null) => guarded(async () => {
    setInputState(state);
    setSaveName(name);
    const c = await call("confirm", d, todayLocal());
    setDraft(d);
    setPlaceLabel(label);
    setConfirmation(c);
    setStage("confirm");
  });
  const reconfirm = (d: BirthDraft) => guarded(async () => {
    setConfirmation(await call("confirm", d, todayLocal()));
    setDraft(d);
  });
  const runCalculation = (d: BirthDraft) => guarded(async () => {
    const r = await call("calculate", d, todayLocal());
    // 保存は、確認した条件(UTC差の修正などを含む)で計算できたあとに行う
    const outcome = saveName ? savePerson(saveName, d, placeLabel) : null;
    const saved = Array.isArray(outcome) ? outcome : null;
    if (saved) setPeople(saved);
    else if (outcome === "full") setError(`保存できるのは${MAX_PEOPLE}人までです。「保存した人」から不要な人を消すと、保存できます。結果は表示しています。`);
    else if (saveName) setError("この端末には保存できませんでした。結果は表示しています。");
    show(r, d, placeLabel, saved && saveName ? saveName : "");
    if (location.hash !== "#glance") location.hash = "glance";
  });
  const pickPerson = (p: SavedPerson) => guarded(async () => {
    const r = await call("calculate", p.draft, todayLocal());
    setInputState(fromSaved(p.draft, p.placeLabel, p.name));
    setSaveName(null);
    show(r, p.draft, p.placeLabel, p.name);
    if (location.hash !== "#glance") location.hash = "glance";
  });
  const restart = () => {
    setResult(null);
    clearSession();
    setPersonName("");
    setConfirmation(null);
    setStage("input");
    setError("");
    if (location.hash) history.replaceState(null, "", location.pathname);
    scrollTo(0, 0);
  };

  return (
    <div class="page">
      <header class="site-header">
        <a class="brand" href="#" onClick={(e) => { if (result) { e.preventDefault(); location.hash = "glance"; } }}>出生プロフィール</a>
        <ExtLink href={HP_URL}>森川尭史のHPへ</ExtLink>
      </header>
      <main ref={main} class={view === "results" && isGlance(route) ? "content is-glance" : "content"}>
        {error && <p class="alert" role="alert">{error}</p>}
        {view === "restoring" && <p class="note" role="status">前の結果を読み込んでいます。</p>}
        {view === "input" && <InputScreen initial={inputState} busy={busy} people={people} onSubmit={submitInput} onPick={pickPerson} onDelete={(id) => setPeople(removePerson(id))} />}
        {view === "confirm" && draft && confirmation && (
          <ConfirmScreen draft={draft} placeLabel={placeLabel} confirmation={confirmation} busy={busy} onBack={() => { setError(""); setStage("input"); }} onChange={reconfirm} onCalculate={runCalculation} />
        )}
        {view === "results" && result && isGlance(route) && <GlanceScreen result={result} personName={personName} content={content} onRestart={restart} />}
        {view === "results" && result && !isGlance(route) && <ResultsScreen result={result} tab={route || "overview"} {...(draft?.time ? { time: draft.time } : {})} placeLabel={placeLabel} personName={personName} content={content} onRestart={restart} />}
        {view === "detail" && result && <DetailScreen result={result} moduleId={route!} itemId={itemId!} content={content} />}
        {view === "about" && <AboutScreen hasResult={!!result} result={result} content={content} />}
        {view === "install" && <InstallScreen hasResult={!!result} />}
      </main>
      <footer class="site-footer">
        <section class="support-box" aria-labelledby="site-support">
          <h2 id="site-support">このサイトを応援する</h2>
          <p>このサイトは無料で公開しています。役に立ったと感じたら、応援していただけるとうれしいです。OFUSE の登録なしで、金額を選んで送れます。</p>
          <ExtLink class="support-link" href="https://ofuse.me/o?uid=107888">応援する</ExtLink>
        </section>
        <aside class="more-contents" aria-label="ほかのコンテンツ">
          <p>ホメオパシー、フラワーエッセンス、ジェムエリクサー、易経など、ほかの無料コンテンツもあります。</p>
          <ExtLink href="https://morikawatakashi.com/contents/">コンテンツ一覧を見る →</ExtLink>
        </aside>
        <p>入力した生年月日・時刻・出生地は、この端末の中だけで扱います。サーバーへ送信せず、サーバーに記録もしません。</p>
        <nav aria-label="サイトの情報">
          <a href="#about">このサイトについて</a>
          <a href="#install">ホーム画面に追加</a>
          {SOURCE_URL ? <ExtLink href={SOURCE_URL}>ソースコード(AGPL)</ExtLink> : <span>ソースコード(公開準備中)</span>}
          <ExtLink href={HP_URL}>森川尭史のHP</ExtLink>
        </nav>
        <p class="version">版: {BUILD_VERSION}</p>
      </footer>
    </div>
  );
}
