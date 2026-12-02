import { castTo } from '@mnaoumov/typescript-lib/object-utils';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import {
  clearFindMatches,
  CURRENT_MATCH_HIGHLIGHT_NAME,
  FIND_HIGHLIGHT_STYLE_ID,
  findTextRanges,
  MATCH_HIGHLIGHT_NAME,
  paintFindMatches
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

describe('findTextRanges', () => {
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

describe('paintFindMatches', () => {
  beforeEach(() => {
    highlights = new Map();
    vi.stubGlobal('CSS', { highlights });
    vi.stubGlobal('Highlight', FakeHighlight);
  });

  it('should paint every match and the current one, and scroll to the current one', () => {
    const doc = createDocument('<p>one</p><p>one</p>');
    const ranges = findTextRanges(doc, 'one');

    paintFindMatches(doc, ranges, 1);

    expect(highlights.get(MATCH_HIGHLIGHT_NAME)?.ranges).toEqual(ranges);
    expect(highlights.get(CURRENT_MATCH_HIGHLIGHT_NAME)?.ranges).toEqual([ranges[1]]);
    expect(scrollIntoViewSpy).toHaveBeenCalledExactlyOnceWith({ block: 'center', inline: 'nearest' });
    // eslint-disable-next-line unicorn/prefer-query-selector -- A plain id lookup.
    expect(doc.getElementById(FIND_HIGHLIGHT_STYLE_ID)?.textContent).toContain(`::highlight(${MATCH_HIGHLIGHT_NAME})`);
  });

  it('should add the highlight style only once', () => {
    const doc = createDocument('<p>one</p>');
    const ranges = findTextRanges(doc, 'one');

    paintFindMatches(doc, ranges, 0);
    paintFindMatches(doc, ranges, 0);

    expect(doc.querySelectorAll(`#${FIND_HIGHLIGHT_STYLE_ID}`)).toHaveLength(1);
  });

  it('should drop the current highlight when there is no current match', () => {
    const doc = createDocument('<p>one</p>');
    highlights.set(CURRENT_MATCH_HIGHLIGHT_NAME, new FakeHighlight());

    paintFindMatches(doc, [], -1);

    expect(highlights.has(CURRENT_MATCH_HIGHLIGHT_NAME)).toBe(false);
    expect(highlights.get(MATCH_HIGHLIGHT_NAME)?.ranges).toEqual([]);
    expect(scrollIntoViewSpy).not.toHaveBeenCalled();
  });

  it('should select the current match where the highlight API is missing', () => {
    vi.stubGlobal('Highlight', undefined);
    const doc = createDocument('<p>one</p>');
    const ranges = findTextRanges(doc, 'one');

    paintFindMatches(doc, ranges, 0);

    expect(doc.getSelection()?.toString()).toBe('one');
    expect(highlights.size).toBe(0);
  });

  it('should do nothing visible where the highlight API is missing and there is no current match', () => {
    vi.stubGlobal('Highlight', undefined);
    const doc = createDocument('<p>one</p>');

    paintFindMatches(doc, [], -1);

    expect(doc.getSelection()?.toString()).toBe('');
    expect(scrollIntoViewSpy).not.toHaveBeenCalled();
  });
});

describe('clearFindMatches', () => {
  it('should delete both highlights', () => {
    highlights = new Map([[CURRENT_MATCH_HIGHLIGHT_NAME, new FakeHighlight()], [MATCH_HIGHLIGHT_NAME, new FakeHighlight()]]);
    vi.stubGlobal('CSS', { highlights });

    clearFindMatches(createDocument('<p>one</p>'));

    expect(highlights.size).toBe(0);
  });

  it('should clear the selection where the highlight API is missing', () => {
    vi.stubGlobal('CSS', {});
    const doc = createDocument('<p>one</p>');
    const range = doc.createRange();
    range.selectNodeContents(doc.body);
    doc.getSelection()?.addRange(range);

    clearFindMatches(doc);

    expect(doc.getSelection()?.rangeCount).toBe(0);
  });

  it('should not throw for a document without a window', () => {
    expect(() => {
      clearFindMatches(document.implementation.createHTMLDocument());
    }).not.toThrow();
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

function createDocument(bodyHtml: string): Document {
  // Parsed apart and moved in, so the global document, which has a window, holds the markup.
  const parsedDoc = new DOMParser().parseFromString(bodyHtml, 'text/html');
  document.body.replaceChildren(...parsedDoc.body.childNodes);
  return document;
}
