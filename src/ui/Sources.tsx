// SPDX-License-Identifier: AGPL-3.0-or-later
// 原典・書籍の案内。解説のたびに同じ本を並べると読みにくいので、体系ごとに1か所へまとめる。
import type { ContentMap } from "./content";
import { ExtLink } from "./ExtLink";

/** 体系ごとの解説データのキーの頭 */
const PREFIX: Readonly<Record<string, string>> = { gene_keys: "gk.", western: "west.", esoteric: "eso.", vedic: "vedic.", numerology: "num." };

export interface BookSource { title: string; author?: string; page?: string; url?: string }

const safeUrl = (url: string | undefined): string | undefined => (url && /^https:\/\//.test(url) ? url : undefined);

/** その体系の解説が挙げている本を、重複を除いて出てきた順に並べる。ページの表記は、どの解説でも同じときだけ残す */
export function moduleSources(moduleId: string, content: ContentMap): BookSource[] {
  const prefix = PREFIX[moduleId];
  if (!prefix) return [];
  const found = new Map<string, { source: BookSource; pages: Set<string> }>();
  for (const [key, record] of content) {
    if (!key.startsWith(prefix)) continue;
    for (const s of record.sources) {
      const id = `${s.title}\n${s.url ?? ""}`;
      const entry = found.get(id) ?? { source: s, pages: new Set<string>() };
      entry.pages.add(s.page ?? "");
      found.set(id, entry);
    }
  }
  return [...found.values()].map(({ source, pages }) => {
    const { page: _page, ...rest } = source;
    const only = pages.size === 1 ? [...pages][0] : "";
    return only ? { ...rest, page: only } : rest;
  });
}

export function SourcesCard({ moduleId, content }: { moduleId: string; content: ContentMap }) {
  const sources = moduleSources(moduleId, content);
  if (!sources.length) return null;
  return (
    <section class="card sources-card" aria-labelledby={`sources-${moduleId}`}>
      <h2 id={`sources-${moduleId}`}>原典・書籍</h2>
      <p class="note">解説のもとになっている本です。詳しく学びたい方は、こちらをご覧ください。</p>
      <ul>
        {sources.map((s, i) => <li key={i}>{safeUrl(s.url) ? <ExtLink href={safeUrl(s.url)!}>{s.title}</ExtLink> : s.title}{s.author ? ` ${s.author}` : ""}{s.page ? ` ${s.page}` : ""}</li>)}
      </ul>
    </section>
  );
}
