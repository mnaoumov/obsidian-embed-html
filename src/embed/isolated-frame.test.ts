import { castTo } from '@mnaoumov/typescript-lib/object-utils';
import {
  describe,
  expect,
  it,
  vi
} from 'vitest';

import type { IsolatedFrameConfig } from './isolated-frame.ts';

import {
  buildConfigMessage,
  buildIsolatedFrameScript,
  CONFIG_MESSAGE_CHANNEL,
  ISOLATED_SANDBOX_TOKENS,
  parseSizeMessage,
  SIZE_MESSAGE_CHANNEL
} from './isolated-frame.ts';

interface FakeParent {
  readonly postMessage: ReturnType<typeof vi.fn>;
}

interface FrameHarness {
  readonly doc: Document;
  readonly fire: (type: string, $event?: unknown) => void;
  readonly observed: unknown[];
  readonly parent: FakeParent;
  readonly resizeCallbacks: (() => void)[];
}

interface FrameHarnessParams {
  readonly config: IsolatedFrameConfig;
  readonly doc?: Document;
  readonly hasResizeObserver?: boolean;
}

function runFrameScript(params: FrameHarnessParams): FrameHarness {
  type Listener = ($event: unknown) => void;
  const doc = params.doc ?? document.implementation.createHTMLDocument('frame');
  const listeners = new Map<string, Listener[]>();
  const observed: unknown[] = [];
  const resizeCallbacks: (() => void)[] = [];
  const parent: FakeParent = { postMessage: vi.fn() };

  class FakeResizeObserver {
    public constructor(callback: () => void) {
      resizeCallbacks.push(callback);
    }

    public observe(target: unknown): void {
      observed.push(target);
    }
  }

  const fakeWindow = {
    addEventListener: (type: string, listener: Listener): void => {
      listeners.set(type, [...(listeners.get(type) ?? []), listener]);
    },
    getComputedStyle: (el: Element): CSSStyleDeclaration => window.getComputedStyle(el),
    innerWidth: 800,
    ResizeObserver: params.hasResizeObserver === false ? undefined : FakeResizeObserver
  };

  const source = buildIsolatedFrameScript(params.config);
  // eslint-disable-next-line no-new-func, @typescript-eslint/no-implied-eval -- The script is shipped as source text, so running that text is the only faithful test of it.
  const run = new Function('window', 'document', 'parent', source) as (win: unknown, d: Document, p: unknown) => void;
  run(fakeWindow, doc, parent);

  return {
    doc,
    fire: (type: string, $event: unknown = {}): void => {
      for (const listener of listeners.get(type) ?? []) {
        listener($event);
      }
    },
    observed,
    parent,
    resizeCallbacks
  };
}

function setHeight(doc: Document, height: number, width: number): void {
  vi.spyOn(doc.documentElement, 'getBoundingClientRect').mockReturnValue(castTo<DOMRect>({ height }));
  Object.defineProperty(doc.body, 'scrollWidth', { configurable: true, value: width });
}

describe('ISOLATED_SANDBOX_TOKENS', () => {
  it('should let scripts run but never hand the document Obsidian\'s origin', () => {
    expect(ISOLATED_SANDBOX_TOKENS).toContain('allow-scripts');
    expect(ISOLATED_SANDBOX_TOKENS).not.toContain('allow-same-origin');
  });
});

describe('buildConfigMessage', () => {
  it('should carry the width keyword on the config channel', () => {
    expect(buildConfigMessage('max-content')).toEqual({ channel: CONFIG_MESSAGE_CHANNEL, widthContentKeyword: 'max-content' });
  });
});

describe('parseSizeMessage', () => {
  it('should accept a well-formed report and round sizes up', () => {
    expect(parseSizeMessage({ channel: SIZE_MESSAGE_CHANNEL, height: 120.2, width: 300 })).toEqual({ height: 121, width: 300 });
  });

  it('should cap absurd sizes', () => {
    expect(parseSizeMessage({ channel: SIZE_MESSAGE_CHANNEL, height: 1e12, width: 0 })).toEqual({ height: 1_000_000, width: 0 });
  });

  it.each([
    null,
    'text',
    42,
    { channel: 'other', height: 1, width: 1 },
    { channel: SIZE_MESSAGE_CHANNEL, height: -1, width: 1 },
    { channel: SIZE_MESSAGE_CHANNEL, height: 1, width: NaN },
    { channel: SIZE_MESSAGE_CHANNEL, height: Infinity, width: 1 },
    { channel: SIZE_MESSAGE_CHANNEL, height: '1', width: 1 },
    { channel: SIZE_MESSAGE_CHANNEL, height: 1 }
  ])('should reject %j', (data) => {
    expect(parseSizeMessage(data)).toBeNull();
  });
});

describe('buildIsolatedFrameScript', () => {
  it('should escape < in the embedded configuration so an id cannot close the script element', () => {
    const source = buildIsolatedFrameScript({ scrollTargetId: '</script><b>', widthContentKeyword: null });

    expect(source).not.toContain('</script>');
    expect(source).toContain('\\u003c/script>');
  });

  it('should report the content size to the parent once the document is ready', () => {
    const doc = document.implementation.createHTMLDocument('frame');
    setHeight(doc, 250.4, 640);

    const harness = runFrameScript({ config: { scrollTargetId: '', widthContentKeyword: null }, doc });

    expect(harness.parent.postMessage).toHaveBeenCalledWith({ channel: SIZE_MESSAGE_CHANNEL, height: 251, width: 640 }, '*');
    expect(harness.observed).toEqual([doc.documentElement, doc.body]);
  });

  it('should not repeat an unchanged report, and send a changed one', () => {
    const doc = document.implementation.createHTMLDocument('frame');
    setHeight(doc, 100, 200);
    const harness = runFrameScript({ config: { scrollTargetId: '', widthContentKeyword: null }, doc });
    harness.parent.postMessage.mockClear();

    harness.resizeCallbacks[0]?.();
    expect(harness.parent.postMessage).not.toHaveBeenCalled();

    setHeight(doc, 150, 200);
    harness.resizeCallbacks[0]?.();
    expect(harness.parent.postMessage).toHaveBeenCalledWith({ channel: SIZE_MESSAGE_CHANNEL, height: 150, width: 200 }, '*');
  });

  it('should report nothing while the document has no body', () => {
    const doc = document.implementation.createHTMLDocument('frame');
    doc.body.remove();

    const harness = runFrameScript({ config: { scrollTargetId: '', widthContentKeyword: null }, doc, hasResizeObserver: false });

    expect(harness.parent.postMessage).not.toHaveBeenCalled();
  });

  it('should wait for DOMContentLoaded while the document is still loading', () => {
    const doc = document.implementation.createHTMLDocument('frame');
    Object.defineProperty(doc, 'readyState', { configurable: true, value: 'loading' });
    const harness = runFrameScript({ config: { scrollTargetId: '', widthContentKeyword: 'max-content' }, doc });

    expect(doc.querySelectorAll(':scope style')).toHaveLength(0);

    doc.dispatchEvent(new Event('DOMContentLoaded'));

    expect(doc.querySelector(':scope style')?.textContent).toBe('body { width: max-content; }');
    expect(harness.parent.postMessage).toHaveBeenCalled();
  });

  it('should apply the content-width keyword, update it from the parent and remove it', () => {
    const harness = runFrameScript({ config: { scrollTargetId: '', widthContentKeyword: 'max-content' } });
    function styles(): NodeListOf<HTMLStyleElement> {
      return harness.doc.querySelectorAll('style');
    }

    expect(styles()[0]?.textContent).toBe('body { width: max-content; }');

    harness.fire('message', { data: { channel: CONFIG_MESSAGE_CHANNEL, widthContentKeyword: 'min-content' }, source: harness.parent });
    expect(styles()).toHaveLength(1);
    expect(styles()[0]?.textContent).toBe('body { width: min-content; }');

    harness.fire('message', { data: { channel: CONFIG_MESSAGE_CHANNEL, widthContentKeyword: 'red; } * { color: red' }, source: harness.parent });
    expect(styles()).toHaveLength(0);

    harness.fire('message', { data: { channel: CONFIG_MESSAGE_CHANNEL, widthContentKeyword: null }, source: harness.parent });
    expect(styles()).toHaveLength(0);
  });

  it('should ignore messages that are not the parent\'s config', () => {
    const harness = runFrameScript({ config: { scrollTargetId: '', widthContentKeyword: null } });

    harness.fire('message', { data: { channel: CONFIG_MESSAGE_CHANNEL, widthContentKeyword: 'max-content' }, source: {} });
    harness.fire('message', { data: { channel: 'other', widthContentKeyword: 'max-content' }, source: harness.parent });
    harness.fire('message', { data: null, source: harness.parent });

    expect(harness.doc.querySelectorAll(':scope style')).toHaveLength(0);
  });

  it('should open clicked links in a new window', () => {
    const harness = runFrameScript({ config: { scrollTargetId: '', widthContentKeyword: null } });
    const anchor = harness.doc.body.createEl('a', { href: 'https://example.com' });
    const inner = anchor.createSpan();
    const outside = harness.doc.body.createDiv();

    inner.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    outside.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    harness.doc.dispatchEvent(new MouseEvent('click'));

    expect(anchor.target).toBe('_blank');
  });

  it('should scroll to the target on load and back off from a sticky header', () => {
    const doc = document.implementation.createHTMLDocument('frame');
    const header = doc.body.createDiv();
    header.style.position = 'sticky';
    const plain = doc.body.createDiv();
    const target = doc.body.createDiv({ attr: { id: 'section' } });
    const scrollBy = vi.fn();
    Object.defineProperty(doc, 'scrollingElement', { configurable: true, value: castTo<Element>({ getBoundingClientRect: () => ({ left: 0, top: -50 }), scrollBy }) });
    vi.spyOn(target, 'getBoundingClientRect').mockReturnValue(castTo<DOMRect>({ height: 20, left: 10, top: 150, width: 100 }));
    vi.spyOn(header, 'getBoundingClientRect').mockReturnValue(castTo<DOMRect>({ bottom: 180 }));
    Object.defineProperty(doc, 'elementsFromPoint', { configurable: true, value: (): Element[] => [target, plain, header, doc.body] });

    const harness = runFrameScript({ config: { scrollTargetId: 'section', widthContentKeyword: null }, doc });
    harness.fire('load');

    expect(scrollBy).toHaveBeenNthCalledWith(1, { behavior: 'instant', left: 10, top: 200 });
    expect(scrollBy).toHaveBeenNthCalledWith(2, { behavior: 'instant', top: -30 });
  });

  it('should scroll without a back-off where there is no hit test, and skip a missing target', () => {
    const doc = document.implementation.createHTMLDocument('frame');
    doc.body.createDiv({ attr: { id: 'section' } });
    const scrollBy = vi.fn();
    Object.defineProperty(doc.documentElement, 'scrollBy', { configurable: true, value: scrollBy });
    Object.defineProperty(doc, 'scrollingElement', { configurable: true, value: null });

    runFrameScript({ config: { scrollTargetId: 'section', widthContentKeyword: null }, doc }).fire('load');
    expect(scrollBy).toHaveBeenCalledTimes(1);

    scrollBy.mockClear();
    runFrameScript({ config: { scrollTargetId: 'missing', widthContentKeyword: null }, doc }).fire('load');
    runFrameScript({ config: { scrollTargetId: '', widthContentKeyword: null }, doc }).fire('load');
    expect(scrollBy).not.toHaveBeenCalled();
  });
});
