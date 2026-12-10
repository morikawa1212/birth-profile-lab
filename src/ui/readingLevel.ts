// SPDX-License-Identifier: AGPL-3.0-or-later
// 秘教占星術の解説の「くわしさ」。選んだときだけ端末の中に残す。サーバーへは送らない。
import { useEffect, useState } from "preact/hooks";
import type { ContentRecord } from "./content";

export type Level = "easy" | "middle" | "expert";
export const LEVELS: readonly { id: Level; label: string; note: string }[] = [
  { id: "easy", label: "初めての人", note: "専門の言葉をなるべく使わずに説明します。" },
  { id: "middle", label: "少し知っている人", note: "星座・ハウス・支配星を使って説明します。" },
  { id: "expert", label: "詳しい人", note: "光線・十字・アスペクトまで説明します。" },
];
export const LEVEL_KEY = "birth-profile-level";

let current: Level | null = null;
const listeners = new Set<() => void>();

export function readLevel(): Level {
  if (current) return current;
  try {
    const v = localStorage.getItem(LEVEL_KEY);
    return LEVELS.some((l) => l.id === v) ? (v as Level) : "easy";
  } catch {
    return "easy";
  }
}

export function setLevel(level: Level): void {
  current = level;
  try {
    localStorage.setItem(LEVEL_KEY, level);
  } catch {
    // 保存できない環境では、ページを開き直すと「初めての人」に戻る
  }
  listeners.forEach((f) => f());
}

export function useLevel(): Level {
  const [level, set] = useState<Level>(readLevel);
  useEffect(() => {
    const f = () => set(readLevel());
    listeners.add(f);
    return () => { listeners.delete(f); };
  }, []);
  return level;
}

/** くわしさ別の文章。詳しい人と、別の文章がない解説では undefined */
export const levelText = (record: ContentRecord | undefined, level: Level): string | undefined =>
  level === "expert" ? undefined : record?.levels?.[level];

/** 一文ずつに分ける。かぎ括弧や丸括弧の中では分けない */
export function sentences(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if ("「『(（".includes(c)) depth++;
    else if ("」』)）".includes(c)) depth = Math.max(0, depth - 1);
    else if ((c === "。" && depth === 0) || c === "\n") {
      const s = text.slice(start, i + 1).trim();
      if (s) out.push(s);
      start = i + 1;
    }
  }
  const rest = text.slice(start).trim();
  if (rest) out.push(rest);
  return out;
}
