// SPDX-License-Identifier: AGPL-3.0-or-later
// 端末の中だけに保存する。サーバーへは送らない。
// - 保存した人: 本人が名前を付けて保存したときだけ、localStorage に残す(複数)。
// - 表示中の結果: ページを読み込み直しても戻れるよう、sessionStorage に入力を置く。タブを閉じると消える。
import type { BirthDraft } from "../time/resolve";

const OLD_KEY = "birth-profile-draft";
const PEOPLE_KEY = "birth-profile-people";
const SESSION_KEY = "birth-profile-session";
/** この端末に保存できる人数 */
export const MAX_PEOPLE = 200;

export interface SavedPerson { id: string; name: string; draft: BirthDraft; placeLabel: string }
export interface SessionState { draft: BirthDraft; placeLabel: string; name: string }

const isDraft = (d: unknown): d is BirthDraft => !!d && typeof d === "object" && typeof (d as BirthDraft).date === "string";
const isPerson = (p: unknown): p is SavedPerson =>
  !!p && typeof p === "object" && typeof (p as SavedPerson).id === "string" && typeof (p as SavedPerson).name === "string" && typeof (p as SavedPerson).placeLabel === "string" && isDraft((p as SavedPerson).draft);
const newId = (): string => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

function writePeople(list: readonly SavedPerson[]): boolean {
  try {
    if (list.length) localStorage.setItem(PEOPLE_KEY, JSON.stringify(list));
    else localStorage.removeItem(PEOPLE_KEY);
    return true;
  } catch {
    return false;
  }
}

/** 保存した人の一覧。以前の版で保存した1件の入力があれば、一覧へ移す */
export function readPeople(): SavedPerson[] {
  try {
    const raw = localStorage.getItem(PEOPLE_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    const people = Array.isArray(list) ? list.filter(isPerson) : [];
    const old = localStorage.getItem(OLD_KEY);
    if (old) {
      const v = JSON.parse(old) as { draft?: unknown; placeLabel?: unknown };
      if (isDraft(v.draft) && !people.length) people.push({ id: newId(), name: "保存した入力", draft: v.draft, placeLabel: typeof v.placeLabel === "string" ? v.placeLabel : "" });
      if (writePeople(people)) localStorage.removeItem(OLD_KEY);
    }
    return people;
  } catch {
    return [];
  }
}

/** 名前を付けて保存する。同じ名前があれば上書きする。上限に達していれば "full"、保存できなければ null */
export function savePerson(name: string, draft: BirthDraft, placeLabel: string): SavedPerson[] | "full" | null {
  const people = readPeople();
  const at = people.findIndex((p) => p.name === name);
  // 上限を超えるときは、古い人を黙って消さずに、保存できないことを伝える
  if (at < 0 && people.length >= MAX_PEOPLE) return "full";
  const person: SavedPerson = { id: at >= 0 ? people[at]!.id : newId(), name, draft, placeLabel };
  const next = at >= 0 ? people.map((p, i) => (i === at ? person : p)) : [...people, person];
  return writePeople(next) ? next : null;
}

export function removePerson(id: string): SavedPerson[] {
  const next = readPeople().filter((p) => p.id !== id);
  writePeople(next);
  return next;
}

export function readSession(): SessionState | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    const v = raw ? (JSON.parse(raw) as Partial<SessionState>) : null;
    return v && isDraft(v.draft) ? { draft: v.draft, placeLabel: typeof v.placeLabel === "string" ? v.placeLabel : "", name: typeof v.name === "string" ? v.name : "" } : null;
  } catch {
    return null;
  }
}
export function writeSession(value: SessionState): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(value));
  } catch {
    // 保存できない環境では、読み込み直すと入力画面に戻る
  }
}
export function clearSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // 保存できない環境では消すものもない
  }
}
