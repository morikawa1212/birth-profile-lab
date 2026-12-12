// SPDX-License-Identifier: AGPL-3.0-or-later
// 「ひと目で見る」画面。文字を減らし、動く絵と短い言葉で全体を感じてもらう。くわしい説明は各体系の画面に置く。
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import type { CalcResult } from "../../engine/worker";
import type { ContentMap } from "../content";
import { ExtLink } from "../ExtLink";
import { SESSION_URL } from "../site";
import { Words } from "./Words";
import { Creature } from "./creature";
import { buildGlance, ELEMENT_INFO, MOTION_INFO, MOTIONS, placeScene, type Card, type CardIcon, type Glance, type Look, type PartId } from "./model";

const prefersStill = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 画面に入ったら一度だけ true になる */
function useSeen<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current || seen) return;
    const o = new IntersectionObserver((list) => { if (list.some((e) => e.isIntersecting)) { setSeen(true); o.disconnect(); } }, { threshold: 0.2 });
    o.observe(ref.current);
    return () => o.disconnect();
  }, [seen]);
  return [ref, seen] as const;
}

function Scene({ name, title, children }: { name: string; title: string; children: ComponentChildren }) {
  const [ref, seen] = useSeen<HTMLElement>();
  return (
    <section ref={ref} class={`g-scene g-${name}${seen ? " is-seen" : ""}`} aria-labelledby={`g-${name}-title`}>
      <div class="g-inner">
        <h2 id={`g-${name}-title`} class="g-title"><Words text={title} /></h2>
        {children}
      </div>
    </section>
  );
}

export function GlanceScreen({ result, personName = "", content, onRestart }: { result: CalcResult; personName?: string; content: ContentMap; onRestart: () => void }) {
  const g = useMemo(() => buildGlance(result.modules, content), [result, content]);
  const [still, setStill] = useState(prefersStill);
  return (
    <div class={`glance${still ? " is-still" : ""}`}>
      <Jump />
      <Hero g={g} still={still} onStill={() => setStill(!still)} notes={result.birth.notes} personName={personName} onRestart={onRestart} />
      {g.road.length > 1 && <Road g={g} />}
      {g.cards.length > 0 && <Cards cards={g.cards} />}
      {g.energy && <Energy energy={g.energy} />}
      {g.places && <Places places={g.places} />}
      {g.lights.length > 0 && <Lights lights={g.lights} />}
      <More onRestart={onRestart} />
    </div>
  );
}

// ---------- 1. キャラクター ----------

/** 保存した名前の呼び方。自分を指す名前は「あなた」、敬称のない名前には「さん」を付ける */
export function callName(name: string): string {
  if (!name || /^(自分|じぶん|わたし|私|僕|ぼく|俺|本人|保存した入力.*)$/.test(name)) return "あなた";
  return /(さん|さま|ちゃん|くん|君|様|殿|氏|先生|父|母|[\s（(].*[）)])$/.test(name) ? name : `${name}さん`;
}

function Hero({ g, still, onStill, notes, personName, onRestart }: { g: Glance; still: boolean; onStill: () => void; notes: readonly string[]; personName: string; onRestart: () => void }) {
  const [picked, setPicked] = useState<PartId>("body");
  const [taps, setTaps] = useState(0);
  const part = g.parts.find((p) => p.id === picked) ?? g.parts[0];
  const choose = (id: PartId) => {
    if (g.parts.some((p) => p.id === id)) setPicked(id);
    setTaps((n) => n + 1);
  };
  return (
    <section class={`g-scene g-hero el-${g.look.main ?? "plain"}`}>
      <div class="g-float" aria-hidden="true">{(g.look.drops.length ? g.look.drops : (["fire", "earth", "air", "water"] as const)).map((e, i) => <i key={i} class={`el-${e} f${i}`} />)}</div>
      <div class="g-inner">
        <h1 tabIndex={-1} class="g-h1">{`${callName(personName)}は、こんな人`}</h1>
        {part && (
          <div class="g-bubble" aria-live="polite">
            <p key={part.id} class="g-bubble-in"><span class="g-lead">{part.lead}</span><strong><Words text={part.text} /></strong></p>
          </div>
        )}
        <div class="g-stage">
          <Stage look={g.look} part={part?.id ?? "body"} taps={taps} still={still} onPick={choose} />
          {taps === 0 && <span class="g-touch" aria-hidden="true">さわってみて</span>}
        </div>
        {g.parts.length > 1 && (
          <div class="g-chips" role="group" aria-label="見るところを選ぶ">
            {g.parts.map((p) => <button key={p.id} type="button" class="g-chip" aria-pressed={p.id === part?.id} onClick={() => choose(p.id)}><PartIcon id={p.id} />{p.chip}</button>)}
          </div>
        )}
        {g.missing && (
          <p class="g-missing">{g.missing === "time" ? "生まれた時刻を入れると、色と顔がつきます。" : "生まれた場所を入れると、顔と星がつきます。"}<button type="button" class="link" onClick={onRestart}>入力する</button></p>
        )}
        {notes.map((n) => <p key={n} class="g-note">{n}</p>)}
        <div class="g-hero-foot">
          {g.secrets.length > 0 && (
            <details class="g-secret">
              <summary>このすがたのひみつ</summary>
              <dl>{g.secrets.map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.text}</dd></div>)}</dl>
            </details>
          )}
          <button type="button" class="g-still" onClick={onStill}>{still ? "動かす" : "動きを止める"}</button>
        </div>
      </div>
    </section>
  );
}

function Stage({ look, part, taps, still, onPick }: { look: Look; part: PartId; taps: number; still: boolean; onPick: (id: PartId) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const creature = useRef<Creature | null>(null);
  useEffect(() => {
    const el = canvas.current!;
    const c = new Creature(el, look);
    creature.current = c;
    if (still) { c.still(); return () => c.stop(); }
    // 画面の外や別のタブでは止めて、電池を使わない
    let visible = true;
    const update = () => (visible && !document.hidden ? c.start() : c.stop());
    const o = new IntersectionObserver((list) => { visible = list[list.length - 1]!.isIntersecting; update(); });
    o.observe(el);
    const aim = (e: PointerEvent) => {
      const b = el.getBoundingClientRect();
      c.aim((e.clientX - b.left - b.width / 2) / b.width, (e.clientY - b.top - b.height / 2) / b.height);
    };
    document.addEventListener("visibilitychange", update);
    addEventListener("pointermove", aim, { passive: true });
    update();
    return () => {
      c.stop();
      o.disconnect();
      document.removeEventListener("visibilitychange", update);
      removeEventListener("pointermove", aim);
    };
  }, [look, still]);
  useEffect(() => creature.current?.select(part, taps > 0), [part, taps, look, still]);
  const tap = (e: MouseEvent) => {
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
    onPick(Creature.hit((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height));
  };
  // 触ると反応するのは飾り。同じことは下のボタンでもできる
  return <canvas ref={canvas} class="g-canvas" role="img" aria-label="生まれたときの星の配置から描いた、あなたのキャラクター" onClick={tap} />;
}

function PartIcon({ id }: { id: PartId }) {
  const d: Readonly<Record<PartId, string>> = {
    body: "M12 3c5 0 8 4 8 9s-3 9-8 9-8-4-8-9 3-9 8-9z",
    face: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8.5 9v2M15.5 9v2M8 14.5c2 2.6 6 2.6 8 0",
    heart: "M12 20C2 13 5 4 12 8.5 19 4 22 13 12 20z",
    star: "M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3.1 1.2-6.2L3 9.6l6.3-.8z",
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d[id]} /></svg>;
}

// ---------- 2. まとめの道 ----------

function Road({ g }: { g: Glance }) {
  return (
    <Scene name="road" title="まとめると">
      <ol class="g-road-list">
        {g.road.map((s, i) => (
          <li key={s.id} class={`g-stop s${i}`}><span class="g-lead">{s.lead}</span><strong><Words text={s.text} /></strong></li>
        ))}
      </ol>
    </Scene>
  );
}

// ---------- 3. トリセツ ----------

const CARD_ICON: Readonly<Record<CardIcon, string>> = {
  love: "M24 40C4 27 9 8 24 17 39 8 44 27 24 40z",
  act: "M27 5 11 27h11l-3 16 18-23H26z",
  role: "M7 37 5 15l11 8 8-14 8 14 11-8-2 22z",
  grow: "M24 43V23M24 25C24 14 16 9 7 10c0 10 6 16 17 15zM24 30c0-9 7-14 17-13 0 9-6 14-17 13z",
  care: "M24 6 4 41h40zM24 19v11M24 35v1",
  step: "M24 4l5 14 14 6-14 5-5 15-5-15-14-5 14-6z",
};

function Cards({ cards }: { cards: readonly Card[] }) {
  return (
    <Scene name="cards" title="あなたのトリセツ">
      <p class="g-hint">カードを押すと、うらが見られます。</p>
      <ul class="g-card-list">{cards.map((c) => <FlipCard key={c.id} card={c} />)}</ul>
    </Scene>
  );
}

function FlipCard({ card: c }: { card: Card }) {
  const [open, setOpen] = useState(false);
  const front = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const turn = (next: boolean) => {
    setOpen(next);
    // 裏返すと押したボタンが隠れるので、見えている面のボタンへ移る
    setTimeout(() => (next ? back : front).current?.focus({ preventScroll: true }), 320);
  };
  return (
    <li class={`g-card c-${c.id}${open ? " is-open" : ""}`}>
      <div class="g-flip">
        <button type="button" ref={front} class="g-face g-front" aria-expanded={open} onClick={() => turn(true)}>
          <svg viewBox="0 0 48 48" aria-hidden="true"><path d={CARD_ICON[c.id]} /></svg>
          <span class="g-lead">{c.front}</span>
          <strong><Words text={c.text} /></strong>
        </button>
        <div class="g-face g-back" onClick={(e) => { if (!(e.target as Element).closest("a,button")) turn(false); }}>
          <p>{c.why}</p>
          <a href={c.href}>くわしく読む</a>
          <button type="button" ref={back} onClick={() => turn(false)}>もどす</button>
        </div>
      </div>
    </li>
  );
}

// ---------- 4. エネルギー ----------

function Energy({ energy }: { energy: NonNullable<Glance["energy"]> }) {
  return (
    <Scene name="energy" title={energy.headline}>
      <ul class="g-tubes">
        {energy.counts.map((x, col) => (
          <li key={x.id} class={`g-tube el-${x.id}`}>
            <div class="g-tube-in" aria-hidden="true">{x.stars.map((s, i) => <span key={s} class="g-ball" style={{ animationDelay: `${col * 90 + i * 170}ms` }} />)}</div>
            <strong>{ELEMENT_INFO[x.id].word}</strong>
            <span class="sr-note">{`${ELEMENT_INFO[x.id].name}の星座にある星: ${x.stars.length ? x.stars.join("、") : "なし"}`}</span>
          </li>
        ))}
      </ul>
      <p class="g-modes">{MOTIONS.map((m) => <span key={m} class={m === energy.motion ? "is-on" : ""}>{MOTION_INFO[m].word}{m === energy.motion && <span class="sr-note">（いちばん強い力）</span>}</span>)}</p>
    </Scene>
  );
}

// ---------- 5. 光が集まる場所 ----------

function Places({ places }: { places: NonNullable<Glance["places"]> }) {
  const max = Math.max(...places.petals.map((p) => p.count));
  const [picked, setPicked] = useState(() => places.petals.find((p) => p.count === max)!.house);
  const now = places.petals[picked - 1]!;
  return (
    <Scene name="places" title={places.headline}>
      <div class="g-flower">
        <svg viewBox="0 0 360 360" aria-hidden="true">
          {places.petals.map((p) => {
            const len = p.count ? 72 + 38 * (p.count / Math.max(3, max)) : 54;
            return (
              <g key={p.house} transform={`translate(180 180) rotate(${(p.house - 1) * 30})`}>
                <path class={`g-petal ${p.count ? `el-${p.element}` : "is-empty"}${p.house === picked ? " is-on" : ""}`} style={{ transitionDelay: `${p.house * 50}ms` }}
                  d={`M0 -24C${-len * 0.4} ${-len * 0.55} ${-len * 0.26} ${-len - 12} 0 ${-len - 14}C${len * 0.26} ${-len - 12} ${len * 0.4} ${-len * 0.55} 0 -24z`} />
                {Array.from({ length: p.count }, (_, i) => <circle key={i} class="g-seed" r="3.6" cy={-len + 2 + i * 12} />)}
              </g>
            );
          })}
          <circle class="g-center" cx="180" cy="180" r="21" />
        </svg>
        {places.petals.map((p) => {
          const a = ((p.house - 1) * 30 * Math.PI) / 180;
          return (
            <button key={p.house} type="button" class={`g-place${p.count ? "" : " is-empty"}`} aria-pressed={p.house === picked} aria-label={`${p.word}（星${p.count}つ）`}
              style={{ left: `${50 + Math.sin(a) * 42}%`, top: `${50 - Math.cos(a) * 42}%` }} onClick={() => setPicked(p.house)}>{p.word}</button>
          );
        })}
      </div>
      <p class="g-place-text" aria-live="polite"><strong><Words text={placeScene(now.house)} /></strong><span>{now.count ? "に、光が集まります。" : "は、のびのび自由な場所です。"}</span></p>
    </Scene>
  );
}

// ---------- 6. 闇から光へ ----------

type Rgb = readonly [number, number, number];
/** 夜から夜明け、朝へ移る色。k は0〜1 */
export function dawn(stops: readonly [Rgb, Rgb, Rgb], k: number): string {
  const [a, b] = k < 0.5 ? [stops[0], stops[1]] : [stops[1], stops[2]];
  const f = k < 0.5 ? k * 2 : k * 2 - 1;
  return `rgb(${a.map((x, i) => Math.round(x + (b[i]! - x) * f)).join(", ")})`;
}
const SKY = [[35, 38, 74], [255, 138, 160], [255, 226, 122]] as const;
const MOOD = [[141, 147, 196], [255, 196, 186], [255, 184, 0]] as const;

function Lights({ lights }: { lights: Glance["lights"] }) {
  const [which, setWhich] = useState(0);
  const [v, setV] = useState(0);
  const now = lights[Math.min(which, lights.length - 1)]!;
  const step = v < 34 ? 0 : v < 67 ? 1 : 2;
  const k = v / 100;
  return (
    <section class="g-scene g-lights" style={{ background: dawn(SKY, k) }} aria-labelledby="g-lights-title">
      <div class="g-inner">
        <h2 id="g-lights-title" class="g-title"><Words text="右へ動かすと、光になる" /></h2>
        {lights.length > 1 && (
          <div class="g-tabs" role="group" aria-label="遺伝子易経の4つの鍵">
            {lights.map((l, i) => <button key={l.label} type="button" aria-pressed={i === which} onClick={() => { setWhich(i); setV(0); }}>{l.label}</button>)}
          </div>
        )}
        <svg class="g-mood" viewBox="0 0 200 200" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => <path key={i} class="g-ray" opacity={Math.max(0, (k - 0.35) / 0.65)} transform={`rotate(${i * 30} 100 100)`} d={`M100 ${34 - 16 * k}V${22 - 18 * k}`} />)}
          <circle fill={dawn(MOOD, k)} cx="100" cy="100" r={46 + 14 * k} />
          <ellipse cx="82" cy={96 - 4 * k} rx="5.5" ry={3 + 6 * k} />
          <ellipse cx="118" cy={96 - 4 * k} rx="5.5" ry={3 + 6 * k} />
          <path class="g-mood-mouth" d={`M${84 - 4 * k} ${124 - 8 * k}Q100 ${110 + 28 * k} ${116 + 4 * k} ${124 - 8 * k}`} />
        </svg>
        <p class="g-word" key={`${which}-${step}`} aria-live="polite">{now.words[step]}</p>
        <input class="g-slider" type="range" min="0" max="100" value={v} aria-label={`${now.label}の闇から光まで`} aria-valuetext={now.words[step]} onInput={(e) => setV(Number((e.target as HTMLInputElement).value))} />
        <p class="g-ends" aria-hidden="true"><span>闇</span><span>才</span><span>光</span></p>
      </div>
    </section>
  );
}

// ---------- 7. くわしく ----------

const MORE: readonly { id: string; ask: string; name: string }[] = [
  { id: "western", ask: "どんな人？", name: "西洋占星術" },
  { id: "vedic", ask: "何を持って生まれた？", name: "インド占星術" },
  { id: "esoteric", ask: "何のために生まれた？", name: "秘教占星術" },
  { id: "numerology", ask: "一生のテーマは？", name: "数秘術" },
  { id: "gene_keys", ask: "毎日見つめることは？", name: "遺伝子易経" },
  { id: "overview", ask: "ぜんぶ読みたい", name: "概要とコピー" },
];

/** いちばん上に置く、くわしい分析への入り口。下の「もっと知りたくなったら」と同じ色にそろえる */
function Jump() {
  const order = ["overview", "western", "vedic", "esoteric", "numerology", "gene_keys"];
  return (
    <nav class="g-jump" aria-label="くわしい分析へ">
      <span class="g-jump-label">くわしく見る</span>
      <ul>
        {order.map((id) => MORE.find((m) => m.id === id)!).map((m) => (
          <li key={m.id}><a class={`m-${m.id}`} href={`#${m.id}`}>{m.id === "overview" ? "概要" : m.name}</a></li>
        ))}
      </ul>
    </nav>
  );
}

function More({ onRestart }: { onRestart: () => void }) {
  return (
    <Scene name="more" title="もっと知りたくなったら">
      <ul class="g-more-list">{MORE.map((m) => <li key={m.id}><a class={`m-${m.id}`} href={`#${m.id}`}><strong><Words text={m.ask} /></strong><span>{m.name}</span></a></li>)}</ul>
      <div class="g-end">
        <ExtLink class="btn primary" href={SESSION_URL}>個別コーチングで話してみる</ExtLink>
        <button type="button" class="btn secondary" onClick={onRestart}>入力をやり直す</button>
      </div>
    </Scene>
  );
}
