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
  FindRequest,
  FindSession
} from '../embed/find-in-document.ts';
import type { FindTarget } from './find-bar-component.ts';

import { findInDocument } from '../embed/find-in-document.ts';
import {
  FIND_BAR_CLASS,
  FindBarComponent
} from './find-bar-component.ts';

interface ScrollableElement {
  // eslint-disable-next-line typescript-dev-toolkit/readonly-interface-members -- Tests replace the method jsdom lacks.
  scrollIntoView: unknown;
}

const HIDDEN_CLASS = 'embed-html-find-bar-hidden';

let parentEl: HTMLElement;
let placeBeforeEl: HTMLElement;
let frameDoc: Document | null;
let unavailableText: null | string;
let findBar: FindBarComponent;
let findRequests: FindRequest[];
let deferredSession: FindSession | null;

describe('FindBarComponent', () => {
  it('should place a hidden bar before the given element', () => {
    expect(findBar.el.hasClass(FIND_BAR_CLASS)).toBe(true);
    expect(findBar.el.hasClass(HIDDEN_CLASS)).toBe(true);
    expect(findBar.el.nextElementSibling).toBe(placeBeforeEl);
    expect(findBar.isOpen()).toBe(false);
    expect(findBar.el.querySelectorAll('button')).toHaveLength(3);
  });

  it('should show the bar and stay silent until there is a query', () => {
    const focusSpy = vi.spyOn(input(), 'focus');
    findBar.open();

    expect(findBar.isOpen()).toBe(true);
    expect(findBar.el.hasClass(HIDDEN_CLASS)).toBe(false);
    expect(findBar.getCountText()).toBe('');
    expect(focusSpy).toHaveBeenCalledOnce();
  });

  it('should search for an initial query and count the matches', () => {
    findBar.open('one');

    expect(findBar.getQuery()).toBe('one');
    expect(findBar.getCountText()).toBe('1 / 3');
    expect(selectedText()).toBe('one');
  });

  it('should keep the query when opened again with an empty one', () => {
    findBar.open('one');
    findBar.navigate(1);
    findBar.open();

    expect(findBar.getQuery()).toBe('one');
    expect(findBar.getCountText()).toBe('2 / 3');
  });

  it('should search again when opened again with a new query', () => {
    findBar.open('one');
    findBar.open('two');

    expect(findBar.getCountText()).toBe('1 / 1');
  });

  it('should move between matches and wrap around', () => {
    findBar.open('one');

    findBar.navigate(1);
    expect(findBar.getCountText()).toBe('2 / 3');
    findBar.navigate(-1);
    findBar.navigate(-1);
    expect(findBar.getCountText()).toBe('3 / 3');
    findBar.navigate(1);
    expect(findBar.getCountText()).toBe('1 / 3');
  });

  it('should move between matches with the buttons', () => {
    findBar.open('one');
    const [previousButton, nextButton] = findBar.el.querySelectorAll('button');

    nextButton?.click();
    expect(findBar.getCountText()).toBe('2 / 3');
    previousButton?.click();
    expect(findBar.getCountText()).toBe('1 / 3');
  });

  it('should not move when there are no matches', () => {
    findBar.open('missing');
    findBar.navigate(1);

    expect(findBar.getCountText()).toBe('0 / 0');
  });

  it('should search after typing stops', () => {
    findBar.open();
    typeOneQuery();

    expect(findBar.getCountText()).toBe('');
    vi.advanceTimersByTime(200);
    expect(findBar.getCountText()).toBe('1 / 3');
  });

  it('should search at once on Enter right after typing, landing on the first match', () => {
    findBar.open();
    typeOneQuery();
    pressKey('Enter');

    expect(findBar.getCountText()).toBe('1 / 3');
  });

  it('should go to the next match on Enter and the previous one on Shift+Enter', () => {
    findBar.open('one');

    pressKey('Enter');
    expect(findBar.getCountText()).toBe('2 / 3');
    pressKey('Enter', true);
    expect(findBar.getCountText()).toBe('1 / 3');
  });

  it('should ignore other keys', () => {
    findBar.open('one');
    pressKey('a');

    expect(findBar.getCountText()).toBe('1 / 3');
    expect(findBar.isOpen()).toBe(true);
  });

  it('should close on Escape and clear what it painted', () => {
    findBar.open('one');
    pressKey('Escape');

    expect(findBar.isOpen()).toBe(false);
    expect(findBar.el.hasClass(HIDDEN_CLASS)).toBe(true);
    expect(selectedText()).toBe('');
  });

  it('should close with the close button', () => {
    findBar.open('one');
    findBar.el.querySelectorAll('button')[2]?.click();

    expect(findBar.isOpen()).toBe(false);
  });

  it('should do nothing when closed while already closed', () => {
    findBar.close();

    expect(findBar.isOpen()).toBe(false);
  });

  it('should search the new document on rerun, keeping the current match', () => {
    findBar.open('one');
    findBar.navigate(1);
    findBar.rerun();

    expect(findBar.getCountText()).toBe('2 / 3');
  });

  it('should clamp the current match on rerun when the document has fewer matches', () => {
    findBar.open('one');
    findBar.navigate(-1);
    setPageParagraphs('one');
    findBar.rerun();

    expect(findBar.getCountText()).toBe('1 / 1');
  });

  it('should not search on rerun while closed', () => {
    findBar.rerun();

    expect(findBar.getCountText()).toBe('');
  });

  it('should replace the query and search at once', () => {
    findBar.setQuery('two');

    expect(findBar.getCountText()).toBe('1 / 1');
  });

  it('should count nothing while the document is not loaded', () => {
    frameDoc = null;
    findBar.open('one');

    expect(findBar.getCountText()).toBe('0 / 0');
    expect(findBar.el.hasClass('is-unavailable')).toBe(false);
  });

  it('should say find is unavailable when there is no page to search on purpose', () => {
    frameDoc = null;
    unavailableText = 'Not available here';
    findBar.open('one');

    expect(findBar.getCountText()).toBe('Not available here');
    expect(findBar.el.hasClass('is-unavailable')).toBe(true);
  });

  it('should show the result of a page that answers later, and keep the match when searched again before it answers', () => {
    const clear = vi.fn();
    const navigate = vi.fn();
    deferredSession = { clear, navigate };
    findBar.open('one');
    expect(findBar.getCountText()).toBe('');

    findRequests[0]?.onResult({ count: 3, currentIndex: 2 });
    expect(findBar.getCountText()).toBe('3 / 3');
    findBar.navigate(1);
    expect(navigate).toHaveBeenCalledExactlyOnceWith(1);

    findBar.rerun();
    expect(clear).toHaveBeenCalledOnce();
    findBar.rerun();
    expect(findRequests.map((request) => request.preferredIndex)).toEqual([0, 2, 2]);
  });

  it('should clear what it painted and remove the bar on unload', () => {
    findBar.open('one');
    findBar.unload();

    expect(selectedText()).toBe('');
    expect(findBar.el.isConnected).toBe(false);
  });
});

beforeEach(() => {
  vi.useFakeTimers();
  castTo<ScrollableElement>(Element.prototype).scrollIntoView = vi.fn();
  setPageParagraphs('one two', 'one', 'One');
  frameDoc = document;
  findRequests = [];
  deferredSession = null;
  unavailableText = null;

  // The bar's own host lives in a document of its own, so searching the page never finds the bar's text.
  const hostDoc = document.implementation.createHTMLDocument();
  parentEl = hostDoc.body.createDiv();
  placeBeforeEl = parentEl.createDiv();
  const findTarget: FindTarget = {
    find: (request): FindSession | null => {
      findRequests.push(request);
      if (deferredSession) {
        return deferredSession;
      }
      return frameDoc ? findInDocument(frameDoc, request) : null;
    },
    getUnavailableText: (): null | string => unavailableText
  };
  findBar = new FindBarComponent({ findTarget, parentEl, placeBeforeEl });
  findBar.load();
});

afterEach(() => {
  findBar.unload();
  vi.useRealTimers();
  document.getSelection()?.removeAllRanges();
});

function input(): HTMLInputElement {
  const inputEl = findBar.el.querySelector('input');
  if (!inputEl) {
    throw new Error('The find bar has no input');
  }
  return inputEl;
}

function pressKey(key: string, isShiftPressed = false): void {
  input().dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey: isShiftPressed }));
}

function selectedText(): string {
  return document.getSelection()?.toString() ?? '';
}

function setPageParagraphs(...texts: string[]): void {
  document.body.empty();
  for (const text of texts) {
    document.body.createEl('p', { text });
  }
}

function typeOneQuery(): void {
  input().value = 'one';
  input().dispatchEvent(new Event('input'));
}
