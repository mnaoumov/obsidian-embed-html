/**
 * @file
 *
 * Finds text in a framed HTML document and paints the matches, without changing the document's DOM.
 */

import { escapeRegExp } from '@mnaoumov/typescript-lib/reg-exp';

/**
 * The name of the highlight that paints every match.
 */
export const MATCH_HIGHLIGHT_NAME = 'embed-html-find-match';

/**
 * The name of the highlight that paints the current match.
 */
export const CURRENT_MATCH_HIGHLIGHT_NAME = 'embed-html-find-current';

/**
 * The id of the `<style>` element that gives the two highlights their colors inside the framed document.
 */
export const FIND_HIGHLIGHT_STYLE_ID = 'embed-html-find-highlight-style';

const STYLE_TAG_NAME = 'style';

// Text that never renders, so a match in it could not be shown or scrolled to.
const SKIPPED_ANCESTORS_SELECTOR = 'script, style, noscript, template, head, title';

// The colors are the framed document's own, not Obsidian's: the page sets its own background, so a theme variable
// from the host could vanish against it. These are the colors Chromium's own find-in-page uses.
const FIND_HIGHLIGHT_CSS = `
::highlight(${MATCH_HIGHLIGHT_NAME}) { background-color: #fdeb4b; color: #000; }
::highlight(${CURRENT_MATCH_HIGHLIGHT_NAME}) { background-color: #ff9632; color: #000; }
`;

/**
 * Removes every match painted by {@link paintFindMatches}.
 *
 * @param doc - The document.
 */
export function clearFindMatches(doc: Document): void {
  const highlights = doc.defaultView?.CSS.highlights;
  if (highlights) {
    highlights.delete(MATCH_HIGHLIGHT_NAME);
    highlights.delete(CURRENT_MATCH_HIGHLIGHT_NAME);
    return;
  }
  doc.getSelection()?.removeAllRanges();
}

/**
 * Finds every case-insensitive occurrence of a query in the rendered text of a document.
 *
 * A match is looked for inside one text node at a time, so a word split by an inline element (`fo<b>o</b>`) is not
 * found. That keeps a match from joining the last word of one block to the first word of the next.
 *
 * @param doc - The document to search.
 * @param query - The text to find. Surrounding whitespace is ignored.
 * @returns The match ranges in document order, created in the document's own realm.
 */
export function findTextRanges(doc: Document, query: string): Range[] {
  const needle = query.trim();
  const root = doc.body as HTMLElement | null;
  if (!needle || !root) {
    return [];
  }

  // A regular expression rather than lower-cased copies: lower-casing can change a text's length (`İ` becomes two code
  // units), so positions found in a copy would not be positions in the text node.
  const needleRegExp = new RegExp(escapeRegExp(needle), 'giu');

  // `NodeFilter` is read from the document's own window, so a frame from another realm is walked by its own constants.
  const nodeFilter = doc.defaultView?.NodeFilter ?? NodeFilter;
  const walker = doc.createTreeWalker(root, nodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      // Every text node under the body has an element parent.
      const parentEl = node.parentNode as Element;
      return parentEl.closest(SKIPPED_ANCESTORS_SELECTOR) ? nodeFilter.FILTER_REJECT : nodeFilter.FILTER_ACCEPT;
    }
  });

  const ranges: Range[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (const match of (node as Text).data.matchAll(needleRegExp)) {
      const range = doc.createRange();
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      ranges.push(range);
    }
  }
  return ranges;
}

/**
 * Paints the matches in a document and scrolls the current one into view.
 *
 * The CSS Custom Highlight API is used where the document's realm has it, so the page's DOM, which its own scripts
 * may hold references into, is never rewritten. Without it, the current match is selected instead.
 *
 * @param doc - The document the ranges belong to.
 * @param ranges - The matches, from {@link findTextRanges}.
 * @param currentIndex - The index of the current match, or `-1` for none.
 */
export function paintFindMatches(doc: Document, ranges: readonly Range[], currentIndex: number): void {
  const win = doc.defaultView;
  const currentRange = ranges[currentIndex];
  const highlights = win?.CSS.highlights;
  const HighlightConstructor = win?.Highlight;

  if (highlights && HighlightConstructor) {
    ensureHighlightStyle(doc);
    highlights.set(MATCH_HIGHLIGHT_NAME, new HighlightConstructor(...ranges));
    if (currentRange) {
      highlights.set(CURRENT_MATCH_HIGHLIGHT_NAME, new HighlightConstructor(currentRange));
    } else {
      highlights.delete(CURRENT_MATCH_HIGHLIGHT_NAME);
    }
  } else if (currentRange) {
    const selection = doc.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(currentRange);
  }

  currentRange?.startContainer.parentElement?.scrollIntoView({ block: 'center', inline: 'nearest' });
}

function ensureHighlightStyle(doc: Document): void {
  // eslint-disable-next-line unicorn/prefer-query-selector -- A plain id lookup.
  if (doc.getElementById(FIND_HIGHLIGHT_STYLE_ID)) {
    return;
  }
  // The rules style the framed page's own document, which `styles.css` never reaches: a `::highlight()` rule only
  // applies inside the document its ranges belong to. This is how `HtmlEmbedComponent` adds its content-width style too.
  doc.head.createEl(STYLE_TAG_NAME, {
    attr: { id: FIND_HIGHLIGHT_STYLE_ID },
    text: FIND_HIGHLIGHT_CSS
  });
}
