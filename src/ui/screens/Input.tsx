// SPDX-License-Identifier: AGPL-3.0-or-later
import { useEffect, useRef, useState } from "preact/hooks";
import type { TimeAccuracy } from "../../core/types";
import { japanExtraIndex, japanIndex, worldIndex } from "../../places/loader";
import { searchPlaces, type PlaceCandidate } from "../../places/search";
import type { BirthDraft } from "../../time/resolve";
import { call, UserError } from "../client";
import { MAX_PEOPLE, type SavedPerson } from "../storage";
import { isStandalone } from "./Install";

type PlaceMode = "japan" | "world" | "manual" | "unknown";
export interface InputState {
  year: string; month: string; day: string; accuracy: TimeAccuracy; time: string; mode: PlaceMode; place: PlaceCandidate | null; zone: string;
  /** 保存するときの名前。保存しないときは空 */
  name: string;
}
const EMPTY: InputState = { year: "", month: "", day: "", accuracy: "exact", time: "", mode: "japan", place: null, zone: "Asia/Tokyo", name: "" };
const toHalf = (s: string) => s.normalize("NFKC").trim();

export function fromSaved(d: BirthDraft, label: string, name = ""): InputState {
  const [year = "", month = "", day = ""] = d.date.split("-");
  return {
    year, month: String(Number(month)), day: String(Number(day)),
    accuracy: d.timeAccuracy ?? "exact", time: d.time ?? "",
    mode: d.place ? "japan" : d.timezone ? "unknown" : "japan",
    place: d.place && d.timezone ? { label, lat: d.place.lat, lon: d.place.lon, timezone: d.timezone } : null,
    zone: d.timezone ?? "Asia/Tokyo",
    name,
  };
}

interface Props {
  initial: InputState | null;
  /** 結果を残したまま別の人を入力するときの、表示中の結果(name は保存していなければ空) */
  current?: { name: string };
  busy: boolean;
  people: readonly SavedPerson[];
  /** 確認へ進む。saveName は、計算したあとに保存するときの名前(保存しないときは null) */
  onSubmit: (d: BirthDraft, label: string, s: InputState, saveName: string | null) => void;
  onPick: (p: SavedPerson) => void;
  onDelete: (id: string) => void;
}

export function InputScreen({ initial, current, busy, people, onSubmit, onPick, onDelete }: Props) {
  const [s, setS] = useState<InputState>(initial ?? EMPTY);
  // 保存した人の入力を直すときは、同じ名前で上書きできるよう、最初から保存にチェックを入れておく
  const [save, setSave] = useState(!!initial?.name);
  const [message, setMessage] = useState("");
  const set = (patch: Partial<InputState>) => setS((v) => ({ ...v, ...patch }));
  const needsTime = s.accuracy !== "unknown";

  const submit = (e: Event) => {
    e.preventDefault();
    setMessage("");
    const y = toHalf(s.year);
    if (!/^\d{4}$/.test(y) || !s.month || !s.day) return setMessage("生年月日を入力してください。年は西暦4桁です。");
    const draft: BirthDraft = { date: `${y}-${s.month.padStart(2, "0")}-${s.day.padStart(2, "0")}`, timeAccuracy: s.accuracy };
    let label = "";
    if (needsTime) {
      if (!s.time) return setMessage("出生時刻を入力してください。わからない場合は「不明」を選んでください。");
      draft.time = s.time;
    }
    if (s.mode === "unknown") {
      draft.timezone = s.zone;
      label = "出生地なし";
    } else if (s.place) {
      draft.place = { lat: s.place.lat, lon: s.place.lon };
      draft.timezone = s.place.timezone;
      label = s.place.label;
    } else {
      return setMessage("出生地を候補から選んでください。わからない場合は「わからない」を選んでください。");
    }
    const name = s.name.trim();
    if (save && !name) return setMessage("保存する名前を入力してください。");
    onSubmit(draft, label, { ...s, name: save ? name : "" }, save ? name : null);
  };

  return (
    <form onSubmit={submit} noValidate autoComplete="off">
      {current ? (
        <>
          <h1 tabIndex={-1}>他の人のプロフィールを見る</h1>
          <p class="lead">{people.length > 0 ? "保存した人から選ぶか、見たい人の出生情報を入力してください。" : "家族や友人など、見たい人の出生情報を入力してください。"}</p>
          <div class="actions back-to-result"><a class="btn secondary" href="#glance">{current.name ? `${current.name}の結果に戻る` : "いまの結果に戻る"}</a></div>
          {!current.name && <p class="note">いまの結果は、次の人を計算すると閉じます。</p>}
        </>
      ) : (
        <>
          <h1 tabIndex={-1}>出生情報を入力する</h1>
          <p class="lead">西洋占星術、インド占星術、秘教占星術、遺伝子易経、数秘術の計算結果を、一度の入力で確認できます。</p>
        </>
      )}
      {!current && !isStandalone() && <p class="note install-hint"><a href="#install">ホーム画面に追加する方法</a>(アイコンからすぐに開けるようになります)</p>}
      {people.length > 0 && <PeopleList people={people} busy={busy} onPick={onPick} onDelete={onDelete} />}
      {people.length > 0 && (s !== EMPTY) && <div class="actions"><button type="button" class="btn secondary" onClick={() => { setS(EMPTY); setSave(false); setMessage(""); }}>別の人を新しく入力する(入力欄を空にする)</button></div>}
      <fieldset>
        <legend>生年月日</legend>
        <div class="date-row">
          <div><label for="year">年(西暦)</label><input id="year" inputMode="numeric" maxLength={4} placeholder="1980" value={s.year} onInput={(e) => set({ year: e.currentTarget.value })} /></div>
          <div><label for="month">月</label><select id="month" value={s.month} onChange={(e) => set({ month: e.currentTarget.value })}><option value="">-</option>{Array.from({ length: 12 }, (_, i) => <option value={i + 1}>{i + 1}</option>)}</select></div>
          <div><label for="day">日</label><select id="day" value={s.day} onChange={(e) => set({ day: e.currentTarget.value })}><option value="">-</option>{Array.from({ length: 31 }, (_, i) => <option value={i + 1}>{i + 1}</option>)}</select></div>
        </div>
      </fieldset>
      <fieldset>
        <legend>出生時刻</legend>
        <div class="radios">
          {([["exact", "正確にわかる"], ["approximate", "おおよそわかる"], ["unknown", "不明"]] as const).map(([v, t]) => (
            <label key={v}><input type="radio" name="accuracy" checked={s.accuracy === v} onChange={() => set({ accuracy: v })} />{t}</label>
          ))}
        </div>
        {needsTime ? (
          <div><label for="time">時刻</label><input id="time" type="time" value={s.time} onInput={(e) => set({ time: e.currentTarget.value })} /></div>
        ) : <p class="note">時刻が不明の場合は、0時0分として計算します。</p>}
      </fieldset>
      <PlacePicker state={s} set={set} />
      <fieldset>
        <legend>入力情報の保存</legend>
        <label class="check"><input type="checkbox" checked={save} onChange={(e) => setSave(e.currentTarget.checked)} />入力情報をこの端末に保存する</label>
        {save && <div><label for="save-name">保存する名前</label><input id="save-name" maxLength={40} autoComplete="off" placeholder={current ? "母" : "自分"} value={s.name} onInput={(e) => set({ name: e.currentTarget.value })} /></div>}
        <p class="note">名前を付けて保存すると、次回からは「保存した人」から選ぶだけで結果を開けます。{MAX_PEOPLE}人まで保存でき、同じ名前で保存すると上書きします。保存先はこの端末の中だけです。共用の端末では使わないでください。</p>
      </fieldset>
      {message && <p class="alert" role="alert">{message}</p>}
      <div class="actions"><button class="btn primary" disabled={busy}>確認へ進む</button></div>
    </form>
  );
}

/** 保存した人の一覧。選ぶとすぐに結果を開く。人数が増えたら名前で探せる */
function PeopleList({ people, busy, onPick, onDelete }: { people: readonly SavedPerson[]; busy: boolean; onPick: (p: SavedPerson) => void; onDelete: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [asking, setAsking] = useState<string | null>(null);
  const key = q.normalize("NFKC").trim().toLowerCase();
  const shown = key ? people.filter((p) => p.name.normalize("NFKC").toLowerCase().includes(key)) : people;
  return (
    <section class="people" aria-labelledby="people-title">
      <h2 id="people-title">保存した人</h2>
      <p class="note">名前を押すと、その人の結果を開きます。この端末には{MAX_PEOPLE}人まで保存できます(いま{people.length}人)。</p>
      {people.length > 3 && <div><label for="people-search">名前で探す</label><input id="people-search" type="search" autoComplete="off" value={q} onInput={(e) => setQ(e.currentTarget.value)} /></div>}
      <ul class="people-list">
        {shown.map((p) => (
          <li key={p.id}>
            <button type="button" class="person" disabled={busy} onClick={() => onPick(p)}>{p.name}<small>{p.draft.date}{p.draft.time ? ` ${p.draft.time}` : ""}{p.placeLabel ? ` ${p.placeLabel}` : ""}</small></button>
            {asking === p.id
              ? <span class="person-ask" role="group" aria-label={`${p.name}の保存を消す確認`}><button type="button" class="link" onClick={() => { setAsking(null); onDelete(p.id); }}>消す</button><button type="button" class="link" onClick={() => setAsking(null)}>やめる</button></span>
              : <button type="button" class="link" aria-label={`${p.name}の保存を消す`} onClick={() => setAsking(p.id)}>消す</button>}
          </li>
        ))}
      </ul>
      {key && shown.length === 0 && <p class="note" role="status">その名前の人は保存されていません。</p>}
    </section>
  );
}

function PlacePicker({ state: s, set }: { state: InputState; set: (p: Partial<InputState>) => void }) {
  const modes: [PlaceMode, string][] = [["japan", "日本"], ["world", "海外"], ["manual", "緯度・経度で入力"], ["unknown", "わからない"]];
  return (
    <fieldset>
      <legend>出生地</legend>
      <div class="radios">
        {modes.map(([m, t]) => <label key={m}><input type="radio" name="place-mode" checked={s.mode === m} onChange={() => set({ mode: m, place: null })} />{t}</label>)}
      </div>
      {(s.mode === "japan" || s.mode === "world") && (s.place
        ? <div class="selected"><span>選択中: <strong>{s.place.label}</strong>{s.place.note ? `(${s.place.note})` : ""}</span><button type="button" class="link" onClick={() => set({ place: null })}>変更する</button></div>
        : <PlaceSearch key={s.mode} mode={s.mode} onPick={(place) => set({ place })} />)}
      {s.mode === "manual" && <ManualPlace place={s.place} onPick={(place) => set({ place })} />}
      {s.mode === "unknown" && (
        <>
          <p class="note">出生地が不明の場合、ハウス、ASC、MC、ラグナは保留します。計算に使うタイムゾーンを選んでください。</p>
          <ZoneSelect value={s.zone} onChange={(zone) => set({ zone })} />
        </>
      )}
    </fieldset>
  );
}

function PlaceSearch({ mode, onPick }: { mode: "japan" | "world"; onPick: (p: PlaceCandidate) => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<PlaceCandidate[]>([]);
  const [extra, setExtra] = useState(false);
  const [state, setState] = useState<"idle" | "loading" | "failed">("loading");
  const token = useRef(0);
  useEffect(() => {
    const mine = ++token.current;
    (async () => {
      try {
        const index = await (mode === "world" ? worldIndex() : extra ? japanExtraIndex() : japanIndex());
        if (mine !== token.current) return;
        setState("idle");
        setHits(searchPlaces(index, q));
      } catch {
        if (mine === token.current) setState("failed");
      }
    })();
  }, [q, extra, mode]);
  return (
    <div class="search">
      <label for="place-search">{mode === "japan" ? "市区町村名(かなでも検索できます)" : "都市名(日本語または英語)"}</label>
      <input id="place-search" type="search" autoComplete="off" autoCorrect="off" spellcheck={false} value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder={mode === "japan" ? "世田谷" : "ニューヨーク"} />
      {state === "loading" && <p class="note" role="status">地名データを読み込んでいます。{mode === "world" ? "海外の都市は約1.5MBあります。" : ""}</p>}
      {state === "failed" && <p class="alert" role="alert">地名データを読み込めませんでした。緯度・経度での入力もできます。</p>}
      {hits.length > 0 && (
        <ul class="candidates" aria-label="候補">
          {hits.map((h) => (
            <li key={`${h.label}${h.lat}${h.lon}`}><button type="button" onClick={() => onPick(h)}>{h.label}{h.note ? <small>{h.note}</small> : null}</button></li>
          ))}
        </ul>
      )}
      {q.trim() && state === "idle" && hits.length === 0 && <p class="note" role="status">候補が見つかりません。</p>}
      {mode === "japan" && q.trim() && (
        <div class="note">
          <p>合併で今はない市町村の場合は、合併後の現在の市町村を選んでください。計算への影響はわずかです。</p>
          <label class="check"><input type="checkbox" checked={extra} onChange={(e) => setExtra(e.currentTarget.checked)} />旧地名・地区名から探す(約0.5MB)</label>
        </div>
      )}
    </div>
  );
}

function ZoneSelect({ value, onChange }: { value: string; onChange: (z: string) => void }) {
  const [zones, setZones] = useState<string[]>([value]);
  useEffect(() => void call("zones").then(setZones).catch(() => undefined), []);
  return (
    <div>
      <label for="zone">タイムゾーン</label>
      <select id="zone" value={value} onChange={(e) => onChange(e.currentTarget.value)}>{zones.map((z) => <option key={z}>{z}</option>)}</select>
    </div>
  );
}

function ManualPlace({ place, onPick }: { place: PlaceCandidate | null; onPick: (p: PlaceCandidate) => void }) {
  const [lat, setLat] = useState(place ? String(place.lat) : "");
  const [lon, setLon] = useState(place ? String(place.lon) : "");
  const [zone, setZone] = useState(place?.timezone ?? "Asia/Tokyo");
  const [message, setMessage] = useState("");
  const apply = async () => {
    setMessage("");
    try {
      if (!lat.trim() || !lon.trim()) throw new UserError("緯度と経度を入力してください。");
      const p = await call("manualPlace", Number(toHalf(lat)), Number(toHalf(lon)), zone);
      onPick(p);
      setMessage("この地点を使います。");
    } catch (e) {
      setMessage(e instanceof UserError ? e.message : "地点を確認できませんでした。");
    }
  };
  return (
    <div class="manual">
      <div class="date-row">
        <div><label for="lat">緯度(北が正)</label><input id="lat" inputMode="decimal" value={lat} onInput={(e) => setLat(e.currentTarget.value)} /></div>
        <div><label for="lon">経度(東が正)</label><input id="lon" inputMode="decimal" value={lon} onInput={(e) => setLon(e.currentTarget.value)} /></div>
      </div>
      <ZoneSelect value={zone} onChange={setZone} />
      <div class="actions"><button type="button" class="btn secondary" onClick={apply}>この地点を使う</button></div>
      {message && <p class="note" role="status">{message}</p>}
    </div>
  );
}
