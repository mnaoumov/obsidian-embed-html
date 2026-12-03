/**
 * @file
 *
 * Finds text in a framed HTML document and paints the matches, without changing the document's DOM.
 *
 * The same two functions search both kinds of frame: the parent calls them on a document it can reach, and an isolated
 * frame runs a copy of their source text, because the parent cannot reach that document.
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

/**
 * The direction of a move between matches: `1` for the next match, `-1` for the previous one.
 */
export type FindDirection = -1 | 1;

/**
 * What to search for, and where to report it.
 */
export interface FindRequest {
  /**
   * Called with the result of the search and of each later move, possibly after the call that caused it returned.
   *
   * @param result - The result.
   */
  readonly onResult: (result: FindResult) => void;

  /**
   * The index of the match to make current, clamped to the matches found.
   */
  readonly preferredIndex: number;

  /**
   * The text to find. Surrounding whitespace is ignored.
   */
  readonly query: string;
}

/**
 * How many matches a search found, and which one is current.
 */
export interface FindResult {
  readonly count: number;

  /**
   * The index of the current match, or `-1` when there is none.
   */
  readonly currentIndex: number;
}

/**
 * One search in one page.
 */
export interface FindSession {
  /**
   * Removes the painted matches and ends the search.
   */
  readonly clear: () => void;

  /**
   * Moves to the next or previous match, wrapping around.
   *
   * @param direction - The direction.
   */
  readonly navigate: (direction: FindDirection) => void;
}

/**
 * A step of a search.
 */
export type PageFindAction = PageFindClearAction | PageFindNavigateAction | PageFindSearchAction;

/**
 * The state of a search in one page, kept between its steps.
 */
export interface PageFindState {
  // eslint-disable-next-line typescript-dev-toolkit/readonly-interface-members -- Each step updates the state in place.
  currentIndex: number;
  // eslint-disable-next-line typescript-dev-toolkit/readonly-interface-members -- Each step updates the state in place.
  ranges: Range[];
}

interface PageFindClearAction {
  readonly type: 'clear';
}

interface PageFindConstants {
  readonly currentHighlightName: string;
  readonly matchHighlightName: string;
  readonly skippedAncestorsSelector: string;
}

interface PageFindNavigateAction {
  readonly direction: FindDirection;
  readonly type: 'navigate';
}

interface PageFindSearchAction {
  /**
   * The source of the regular expression to find, from {@link buildFindPattern}.
   */
  readonly pattern: string;
  readonly preferredIndex: number;
  readonly type: 'find';
}

const STYLE_TAG_NAME = 'style';

// The colors are the framed document's own, not Obsidian's: the page sets its own background, so a theme variable from
// the host could vanish against it. These are the colors Chromium's own find-in-page uses.
const FIND_HIGHLIGHT_CSS = `
::highlight(${MATCH_HIGHLIGHT_NAME}) { background-color: #fdeb4b; color: #000; }
::highlight(${CURRENT_MATCH_HIGHLIGHT_NAME}) { background-color: #ff9632; color: #000; }
`;

/**
 * The constants {@link updatePageFindState} and {@link paintPageFindState} need. Passed in, because the copies that run in an isolated frame cannot
 * see this module.
 */
export const PAGE_FIND_CONSTANTS: PageFindConstants = {
  currentHighlightName: CURRENT_MATCH_HIGHLIGHT_NAME,
  matchHighlightName: MATCH_HIGHLIGHT_NAME,
  // Text that never renders, so a match in it could not be shown or scrolled to.
  skippedAncestorsSelector: 'script, style, noscript, template, head, title'
};

/**
 * Builds the source of the regular expression that finds a query literally.
 *
 * @param query - The text to find. Surrounding whitespace is ignored.
 * @returns The source, or `''` for an empty query.
 */
export function buildFindPattern(query: string): string {
  return escapeRegExp(query.trim());
}

/**
 * Adds the style that colors the painted matches to a document, unless it already has it.
 *
 * @param doc - The document.
 */
export function ensureFindHighlightStyle(doc: Document): void {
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

/**
 * Searches a document the caller can reach. The results are reported before each call returns.
 *
 * @param doc - The document.
 * @param request - What to search for, and where to report it.
 * @returns The search.
 */
export function findInDocument(doc: Document, request: FindRequest): FindSession {
  const state: PageFindState = { currentIndex: -1, ranges: [] };
  ensureFindHighlightStyle(doc);
  apply({ pattern: buildFindPattern(request.query), preferredIndex: request.preferredIndex, type: 'find' });
  report();
  return {
    clear: (): void => {
      apply({ type: 'clear' });
    },
    navigate: (direction): void => {
      apply({ direction, type: 'navigate' });
      report();
    }
  };

  function apply(action: PageFindAction): void {
    updatePageFindState(doc, state, action, PAGE_FIND_CONSTANTS);
    paintPageFindState(doc, state, PAGE_FIND_CONSTANTS);
  }

  function report(): void {
    request.onResult({ count: state.ranges.length, currentIndex: state.currentIndex });
  }
}

/**
 * Paints the matches of a search and scrolls the current one into view. With no matches, removes what was painted.
 *
 * The CSS Custom Highlight API is used where the document's realm has it, so the page's DOM, which its own scripts may
 * hold references into, is never rewritten. Without it, the current match is selected instead.
 *
 * The same limits apply to it as to {@link updatePageFindState}, for the same reason.
 *
 * @param doc - The searched document.
 * @param state - The state of the search.
 * @param constants - {@link PAGE_FIND_CONSTANTS}.
 */
export function paintPageFindState(doc: Document, state: PageFindState, constants: PageFindConstants): void {
  const highlights = doc.defaultView?.CSS.highlights;
  const HighlightConstructor = doc.defaultView?.Highlight;
  const currentRange = state.ranges[state.currentIndex];

  if (highlights && HighlightConstructor) {
    highlights.delete(constants.matchHighlightName);
    highlights.delete(constants.currentHighlightName);
    if (currentRange) {
      highlights.set(constants.matchHighlightName, new HighlightConstructor(...state.ranges));
      highlights.set(constants.currentHighlightName, new HighlightConstructor(currentRange));
    }
  } else {
    const selection = doc.getSelection();
    selection?.removeAllRanges();
    if (currentRange) {
      selection?.addRange(currentRange);
    }
  }

  currentRange?.startContainer.parentElement?.scrollIntoView({ block: 'center', inline: 'nearest' });
}

/**
 * Runs one step of a search: finds every case-insensitive occurrence, moves between them, or forgets them.
 *
 * A match is looked for inside one text node at a time, so a word split by an inline element (`fo<b>o</b>`) is not
 * found. That keeps a match from joining the last word of one block to the first word of the next.
 *
 * The SOURCE TEXT of this function is embedded in the isolated frame's script. So it must name nothing outside itself
 * but browser globals, and must hold no function that has a name (a nested declaration, or a function assigned to a
 * variable): the bundler's `keepNames` wraps each such function in a helper the frame does not have.
 *
 * @param doc - The document to search.
 * @param state - The state of the search, updated in place.
 * @param action - The step.
 * @param constants - {@link PAGE_FIND_CONSTANTS}.
 */
export function updatePageFindState(doc: Document, state: PageFindState, action: PageFindAction, constants: PageFindConstants): void {
  if (action.type === 'navigate') {
    if (state.ranges.length > 0) {
      state.currentIndex = (state.currentIndex + action.direction + state.ranges.length) % state.ranges.length;
    }
    return;
  }

  state.ranges = [];
  state.currentIndex = -1;
  const root = doc.body as HTMLElement | null;
  if (action.type === 'clear' || !action.pattern || !root) {
    return;
  }

  // A regular expression rather than lower-cased copies: lower-casing can change a text's length (`İ` becomes two code
  // units), so positions found in a copy would not be positions in the text node.
  const needleRegExp = new RegExp(action.pattern, 'giu');
  // `NodeFilter` is read from the document's own window, so a frame from another realm is walked by its own constants.
  const nodeFilter = doc.defaultView?.NodeFilter ?? NodeFilter;
  const walker = doc.createTreeWalker(root, nodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      // Every text node under the body has an element parent.
      const parentEl = node.parentNode as Element;
      return parentEl.closest(constants.skippedAncestorsSelector) ? nodeFilter.FILTER_REJECT : nodeFilter.FILTER_ACCEPT;
    }
  });
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (const match of (node as Text).data.matchAll(needleRegExp)) {
      const range = doc.createRange();
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      state.ranges.push(range);
    }
  }
  state.currentIndex = Math.min(Math.max(action.preferredIndex, 0), state.ranges.length - 1);
}
