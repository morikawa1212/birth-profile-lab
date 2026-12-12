// SPDX-License-Identifier: AGPL-3.0-or-later
// 総合的な読み解きのカードと、くわしさの切り替え。すべての体系で同じ見た目にする。
import type { SynthesisBlock, SynthesisSection } from "../synthesisParts";
import { Lines } from "../Lines";
import { LEVELS, setLevel, useLevel, type Level } from "../readingLevel";

/** くわしさの切り替え。すべての体系の文章に効く */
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

export function SynthesisCard({ id, build, notice, showSwitch = true }: { id: string; build: (level: Level) => readonly SynthesisSection[]; notice?: string; showSwitch?: boolean }) {
  const level = useLevel();
  const sections = build(level);
  // 解説データを読み込めなかったときは、見出しだけの空のカードを出さない
  if (!sections.length) return null;
  return (
    <section class="card synthesis-card" aria-labelledby={`${id}-synthesis-title`}>
      <h2 id={`${id}-synthesis-title`}>総合的な読み解き</h2>
      {showSwitch && <LevelSwitch />}
      {notice && <p class="notice">{notice}</p>}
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
