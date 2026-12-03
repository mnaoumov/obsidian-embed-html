import { castTo } from '@mnaoumov/typescript-lib/object-utils';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import type {
  FindResult,
  PageFindAction,
  PageFindState
} from './find-in-document.ts';

import {
  buildFindPattern,
  CURRENT_MATCH_HIGHLIGHT_NAME,
  FIND_HIGHLIGHT_STYLE_ID,
  findInDocument,
  MATCH_HIGHLIGHT_NAME,
  PAGE_FIND_CONSTANTS,
  paintPageFindState,
  updatePageFindState
} from './find-in-document.ts';

interface ScrollableElement {
  // eslint-disable-next-line typescript-dev-toolkit/readonly-interface-members -- Tests replace the method jsdom lacks.
  scrollIntoView: unknown;
}

class FakeHighlight {
  public readonly ranges: Range[];

  public constructor(...ranges: Range[]) {
    this.ranges = ranges;
  }
}

let scrollIntoViewSpy: ReturnType<typeof vi.fn>;
let highlights: Map<string, FakeHighlight>;

describe('updatePageFindState', () => {
  it('should find every case-insensitive match in document order', () => {
    const doc = createDocument('<p>Alpha beta ALPHA</p><div>alphabet</div>');

    const ranges = findTextRanges(doc, 'alpha');

    expect(ranges.map((range) => range.toString())).toEqual(['Alpha', 'ALPHA', 'alpha']);
  });

  it('should find matches that do not overlap', () => {
    const doc = createDocument('<p>aaaa</p>');

    expect(findTextRanges(doc, 'aa')).toHaveLength(2);
  });

  it('should place a match correctly after a character whose lower case is longer', () => {
    const doc = createDocument('<p>İİ needle</p>');

    expect(findTextRanges(doc, 'NEEDLE').map((range) => range.toString())).toEqual(['needle']);
  });

  it('should take the query literally', () => {
    const doc = createDocument('<p>a.b axb</p>');

    expect(findTextRanges(doc, 'a.b').map((range) => range.toString())).toEqual(['a.b']);
  });

  it('should ignore surrounding whitespace in the query', () => {
    const doc = createDocument('<p>needle</p>');

    expect(findTextRanges(doc, '  needle ')).toHaveLength(1);
  });

  it('should skip text that never renders', () => {
    const doc = createDocument('<p>shown</p><script>var shown = 1;</script><style>.shown {}</style><noscript>shown</noscript>');

    expect(findTextRanges(doc, 'shown')).toHaveLength(1);
  });

  it('should return no ranges for an empty query', () => {
    const doc = createDocument('<p>text</p>');

    expect(findTextRanges(doc, ' '.repeat(3))).toEqual([]);
  });

  it('should return no ranges when nothing matches', () => {
    const doc = createDocument('<p>text</p>');

    expect(findTextRanges(doc, 'missing')).toEqual([]);
  });

  it('should return no ranges for a document without a body', () => {
    const doc = document.implementation.createDocument(null, 'root');

    expect(findTextRanges(doc, 'text')).toEqual([]);
  });

  it('should use the global NodeFilter for a document without a window', () => {
    const doc = document.implementation.createHTMLDocument();
    doc.body.createEl('p', { text: 'needle' });

    expect(findTextRanges(doc, 'needle')).toHaveLength(1);
  });
});

describe('paintPageFindState', () => {
  beforeEach(() => {
    highlights = new Map();
    vi.stubGlobal('CSS', { highlights });
    vi.stubGlobal('Highlight', FakeHighlight);
  });

  it('should paint every match and the current one, and scroll to the current one', () => {
    const doc = createDocument('<p>one</p><p>one</p>');
    const state = createState();

    expect(apply(doc, state, { pattern: 'one', preferredIndex: 1, type: 'find' })).toEqual({ count: 2, currentIndex: 1 });

    expect(highlights.get(MATCH_HIGHLIGHT_NAME)?.ranges).toEqual(state.ranges);
    expect(highlights.get(CURRENT_MATCH_HIGHLIGHT_NAME)?.ranges).toEqual([state.ranges[1]]);
    expect(scrollIntoViewSpy).toHaveBeenCalledExactlyOnceWith({ block: 'center', inline: 'nearest' });
  });

  it('should clamp the preferred index to the matches found', () => {
    const doc = createDocument('<p>one</p><p>one</p>');

    expect(apply(doc, createState(), { pattern: 'one', preferredIndex: 9, type: 'find' }).currentIndex).toBe(1);
    expect(apply(doc, createState(), { pattern: 'one', preferredIndex: -1, type: 'find' }).currentIndex).toBe(0);
  });

  it('should move between matches and wrap around', () => {
    const doc = createDocument('<p>one</p><p>one</p>');
    const state = createState();
    apply(doc, state, { pattern: 'one', preferredIndex: 0, type: 'find' });

    expect(apply(doc, state, { direction: -1, type: 'navigate' })).toEqual({ count: 2, currentIndex: 1 });
    expect(highlights.get(CURRENT_MATCH_HIGHLIGHT_NAME)?.ranges).toEqual([state.ranges[1]]);
    expect(apply(doc, state, { direction: 1, type: 'navigate' })).toEqual({ count: 2, currentIndex: 0 });
  });

  it('should not move when there are no matches', () => {
    expect(apply(createDocument('<p>one</p>'), createState(), { direction: 1, type: 'navigate' })).toEqual({ count: 0, currentIndex: -1 });
  });

  it('should drop the current highlight when nothing matches', () => {
    const doc = createDocument('<p>one</p>');
    highlights.set(CURRENT_MATCH_HIGHLIGHT_NAME, new FakeHighlight());

    expect(apply(doc, createState(), { pattern: 'missing', preferredIndex: 0, type: 'find' })).toEqual({ count: 0, currentIndex: -1 });

    expect(highlights.has(CURRENT_MATCH_HIGHLIGHT_NAME)).toBe(false);
    expect(highlights.size).toBe(0);
    expect(scrollIntoViewSpy).not.toHaveBeenCalled();
  });

  it('should delete both highlights on clear', () => {
    const doc = createDocument('<p>one</p>');
    const state = createState();
    apply(doc, state, { pattern: 'one', preferredIndex: 0, type: 'find' });

    expect(apply(doc, state, { type: 'clear' })).toEqual({ count: 0, currentIndex: -1 });

    expect(highlights.size).toBe(0);
    expect(state).toEqual({ currentIndex: -1, ranges: [] });
  });

  it('should select the current match where the highlight API is missing', () => {
    vi.stubGlobal('CSS', {});
    vi.stubGlobal('Highlight', undefined);
    const doc = createDocument('<p>one</p>');
    const state = createState();
    apply(doc, state, { pattern: 'one', preferredIndex: 0, type: 'find' });

    expect(doc.getSelection()?.toString()).toBe('one');

    apply(doc, state, { type: 'clear' });
    expect(doc.getSelection()?.rangeCount).toBe(0);
  });

  it('should not throw on clear for a document without a window', () => {
    expect(() => {
      apply(document.implementation.createHTMLDocument(), createState(), { type: 'clear' });
    }).not.toThrow();
  });

  it('should hold no named nested function, which the bundler would wrap in a helper the frame does not have', () => {
    for (const pageFunction of [updatePageFindState, paintPageFindState]) {
      const source = pageFunction.toString();
      expect(source.match(/\bfunction\b/gu)).toHaveLength(1);
      expect(source).not.toContain('=>');
    }
  });
});

describe('findInDocument', () => {
  it('should add the highlight style only once', () => {
    const doc = createDocument('<p>one</p>');

    findInDocument(doc, { onResult: vi.fn(), preferredIndex: 0, query: 'one' });
    findInDocument(doc, { onResult: vi.fn(), preferredIndex: 0, query: 'one' });

    expect(doc.querySelectorAll(`#${FIND_HIGHLIGHT_STYLE_ID}`)).toHaveLength(1);
    // eslint-disable-next-line unicorn/prefer-query-selector -- A plain id lookup.
    expect(doc.getElementById(FIND_HIGHLIGHT_STYLE_ID)?.textContent).toContain(`::highlight(${MATCH_HIGHLIGHT_NAME})`);
  });

  it('should report each step and clear at the end', () => {
    const doc = createDocument('<p>a.b</p><p>A.B</p><p>axb</p>');
    const onResult = vi.fn();

    const session = findInDocument(doc, { onResult, preferredIndex: 0, query: ' a.b ' });
    expect(onResult).toHaveBeenLastCalledWith({ count: 2, currentIndex: 0 });

    session.navigate(1);
    expect(onResult).toHaveBeenLastCalledWith({ count: 2, currentIndex: 1 });

    session.clear();
    expect(onResult).toHaveBeenCalledTimes(2);
    expect(doc.getSelection()?.rangeCount).toBe(0);
  });
});

beforeEach(() => {
  scrollIntoViewSpy = vi.fn();
  castTo<ScrollableElement>(Element.prototype).scrollIntoView = scrollIntoViewSpy;
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.getSelection()?.removeAllRanges();
  // eslint-disable-next-line unicorn/prefer-query-selector -- A plain id lookup.
  document.getElementById(FIND_HIGHLIGHT_STYLE_ID)?.remove();
});

function apply(doc: Document, state: PageFindState, action: PageFindAction): FindResult {
  updatePageFindState(doc, state, action, PAGE_FIND_CONSTANTS);
  paintPageFindState(doc, state, PAGE_FIND_CONSTANTS);
  return { count: state.ranges.length, currentIndex: state.currentIndex };
}

function createDocument(bodyHtml: string): Document {
  // Parsed apart and moved in, so the global document, which has a window, holds the markup.
  const parsedDoc = new DOMParser().parseFromString(bodyHtml, 'text/html');
  document.body.replaceChildren(...parsedDoc.body.childNodes);
  return document;
}

function createState(): PageFindState {
  return { currentIndex: -1, ranges: [] };
}

function findTextRanges(doc: Document, query: string): Range[] {
  const state = createState();
  apply(doc, state, { pattern: buildFindPattern(query), preferredIndex: 0, type: 'find' });
  return state.ranges;
}
