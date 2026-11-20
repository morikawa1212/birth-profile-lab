import type { ComponentChildren } from "preact";

/** アプリの外へ出るリンク。結果の画面を残すため、新しいタブで開く */
export function ExtLink({ href, class: cls, children }: { href: string; class?: string; children: ComponentChildren }) {
  return <a class={cls} href={href} target="_blank" rel="noopener noreferrer">{children}<span class="sr-note">(新しいタブで開きます)</span></a>;
}
