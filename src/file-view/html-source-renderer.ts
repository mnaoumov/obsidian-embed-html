/**
 * @file
 *
 * Renders HTML source as a read-only, syntax-highlighted block for the file view's source mode.
 */

import type { HtmlSourceTokenKind } from './html-source-tokenizer.ts';

import { tokenizeHtmlSource } from './html-source-tokenizer.ts';

/**
 * The class of the scrolling element that holds the source.
 */
export const HTML_SOURCE_CLASS = 'embed-html-source';

/**
 * Source past this many characters is shown as plain text: each highlighted token is its own element, and a
 * multi-megabyte file would otherwise freeze the pane.
 */
export const HIGHLIGHT_CHARACTER_LIMIT = 200_000;

/**
 * Renders HTML source into a container as a scrolling `<pre>` of highlighted tokens. The source is only ever set as
 * text, never parsed as HTML.
 *
 * @param containerEl - The element to render into.
 * @param source - The HTML source.
 * @returns The scrolling element that holds the source.
 */
export function renderHtmlSource(containerEl: HTMLElement, source: string): HTMLElement {
  const sourceEl = containerEl.createDiv({ cls: HTML_SOURCE_CLASS });
  const preEl = sourceEl.createEl('pre');
  const highlightedSource = source.slice(0, HIGHLIGHT_CHARACTER_LIMIT);
  for (const token of tokenizeHtmlSource(highlightedSource)) {
    if (token.kind === null) {
      preEl.appendText(token.text);
    } else {
      preEl.createSpan({ cls: getTokenClass(token.kind), text: token.text });
    }
  }
  if (source.length > HIGHLIGHT_CHARACTER_LIMIT) {
    preEl.appendText(source.slice(HIGHLIGHT_CHARACTER_LIMIT));
  }
  return sourceEl;
}

function getTokenClass(kind: Exclude<HtmlSourceTokenKind, null>): string {
  return `${HTML_SOURCE_CLASS}-${kind}`;
}
