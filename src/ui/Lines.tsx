// SPDX-License-Identifier: AGPL-3.0-or-later
// 文章を一文ずつ行を分けて表示する。
import { sentences } from "./readingLevel";

export function Lines({ text }: { text: string | readonly string[] }) {
  const lines = typeof text === "string" ? sentences(text) : text;
  return <p class="lines">{lines.map((s, i) => <span key={i}>{s}</span>)}</p>;
}
