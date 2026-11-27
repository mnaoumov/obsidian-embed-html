/**
 * The isolated mode of a vault HTML embed.
 *
 * A vault embed is a `srcdoc` iframe, and a `srcdoc` document shares Obsidian's origin, so its scripts can
 * reach `parent.app` and, on desktop, Node. The isolated mode adds a `sandbox` attribute WITHOUT
 * `allow-same-origin`, which gives the framed document an opaque origin: the parent can no longer read its
 * `contentDocument`, and the document can no longer read the parent.
 *
 * Everything the parent used to do through `contentDocument` therefore moves into a small script injected
 * into the document itself, which talks to the parent over `postMessage`: it reports the content size,
 * applies the content-width style, sends link clicks to a new window, and scrolls to the `#id` target.
 *
 * The approach follows `HTML Widget Embed` and `BetterHTMLReader`, which frame pages the same way; the code
 * is written from scratch.
 */

import type { ContentKeyword } from '../sizing/size-spec.ts';

import { CONTENT_KEYWORDS } from '../sizing/size-spec.ts';

/**
 * The `sandbox` tokens of an isolated embed. `allow-same-origin` is deliberately absent: it is the one token
 * that would hand the document Obsidian's origin back. `allow-popups-to-escape-sandbox` lets a link the
 * frame opens in a new window load normally rather than as another sandboxed document.
 */
export const ISOLATED_SANDBOX_TOKENS = [
  'allow-downloads',
  'allow-forms',
  'allow-modals',
  'allow-popups',
  'allow-popups-to-escape-sandbox',
  'allow-scripts'
] as const;

/**
 * The `channel` of a size report the frame sends to the parent.
 */
export const SIZE_MESSAGE_CHANNEL = 'embed-html:size';

/**
 * The `channel` of a configuration message the parent sends to the frame.
 */
export const CONFIG_MESSAGE_CHANNEL = 'embed-html:config';

/**
 * The largest size, in pixels, the parent accepts from a frame. The framed document is untrusted, and an
 * absurd value would only stretch the note.
 */
const MAX_REPORTED_SIZE_IN_PIXELS = 1_000_000;

/**
 * What the frame needs to know about the embed.
 */
export interface IsolatedFrameConfig {
  /**
   * The `#id` target to scroll to, or `''` for none. `mode=extract` is applied before the document is
   * framed, so only the scroll target travels.
   */
  readonly scrollTargetId: string;

  /**
   * The content keyword the `body` width is set to, or `null` when the width is not content-driven.
   */
  readonly widthContentKeyword: ContentKeyword | null;
}

/**
 * A size report from the frame, in whole pixels.
 */
export interface IsolatedFrameSize {
  readonly height: number;
  readonly width: number;
}

/**
 * Builds the configuration message the parent posts to the frame when the embed's size spec changes.
 *
 * @param widthContentKeyword - The content keyword for the `body` width, or `null`.
 * @returns The message.
 */
export function buildConfigMessage(widthContentKeyword: ContentKeyword | null): Record<string, unknown> {
  return {
    channel: CONFIG_MESSAGE_CHANNEL,
    widthContentKeyword
  };
}

/**
 * Builds the source of the script injected into an isolated document.
 *
 * The script is plain ES2015 that references nothing but `window`, `document` and `parent`, so it can run in
 * any document and be exercised in a unit test with stand-ins for all three. The configuration is embedded
 * as JSON with every `<` escaped, so an `#id` holding `</script>` cannot end the element early.
 *
 * @param config - The embed's configuration.
 * @returns The script source.
 */
export function buildIsolatedFrameScript(config: IsolatedFrameConfig): string {
  const configJson = JSON.stringify(config).replaceAll('<', '\\u003c');
  return `(function (config) {
  'use strict';
  var SIZE_CHANNEL = ${JSON.stringify(SIZE_MESSAGE_CHANNEL)};
  var CONFIG_CHANNEL = ${JSON.stringify(CONFIG_MESSAGE_CHANNEL)};
  var CONTENT_KEYWORDS = ${JSON.stringify(CONTENT_KEYWORDS)};
  var widthKeyword = null;
  var widthStyleEl = null;
  var lastHeight = -1;
  var lastWidth = -1;

  function report() {
    var root = document.documentElement;
    var body = document.body;
    if (!root || !body) {
      return;
    }
    // The root's own box, not its scrollHeight: scrollHeight never drops below the frame's viewport, so a
    // short page would keep whatever height the frame already has.
    var height = Math.ceil(root.getBoundingClientRect().height);
    var width = Math.ceil(body.scrollWidth);
    if (height === lastHeight && width === lastWidth) {
      return;
    }
    lastHeight = height;
    lastWidth = width;
    parent.postMessage({ channel: SIZE_CHANNEL, height: height, width: width }, '*');
  }

  function applyWidthKeyword(keyword) {
    widthKeyword = CONTENT_KEYWORDS.indexOf(keyword) === -1 ? null : keyword;
    if (!widthKeyword) {
      if (widthStyleEl) {
        widthStyleEl.remove();
        widthStyleEl = null;
      }
    } else {
      if (!widthStyleEl) {
        widthStyleEl = document.createElement('style');
        (document.head || document.documentElement).appendChild(widthStyleEl);
      }
      widthStyleEl.textContent = 'body { width: ' + widthKeyword + '; }';
    }
    lastHeight = -1;
    lastWidth = -1;
    report();
  }

  function measureStickyOverlap(el) {
    if (typeof document.elementsFromPoint !== 'function') {
      return 0;
    }
    var rect = el.getBoundingClientRect();
    var x = Math.min(Math.max(rect.left + rect.width / 2, 0), window.innerWidth - 1);
    var y = Math.max(rect.top, 0) + 1;
    var overlap = 0;
    var candidates = document.elementsFromPoint(x, y);
    for (var i = 0; i < candidates.length; i++) {
      var candidate = candidates[i];
      if (candidate.contains(el) || el.contains(candidate)) {
        continue;
      }
      var position = window.getComputedStyle(candidate).position;
      if (position !== 'fixed' && position !== 'sticky') {
        continue;
      }
      overlap = Math.max(overlap, candidate.getBoundingClientRect().bottom - rect.top);
    }
    return Math.max(overlap, 0);
  }

  function scrollToTarget() {
    if (!config.scrollTargetId) {
      return;
    }
    var el = document.getElementById(config.scrollTargetId);
    if (!el) {
      return;
    }
    var scrollingEl = document.scrollingElement || document.documentElement;
    var rect = el.getBoundingClientRect();
    var scrollingRect = scrollingEl.getBoundingClientRect();
    scrollingEl.scrollBy({ behavior: 'instant', left: rect.left - scrollingRect.left, top: rect.top - scrollingRect.top });
    var overlap = measureStickyOverlap(el);
    if (overlap > 0) {
      scrollingEl.scrollBy({ behavior: 'instant', top: -overlap });
    }
  }

  function start() {
    applyWidthKeyword(config.widthContentKeyword);
    if (typeof window.ResizeObserver === 'function') {
      var observer = new window.ResizeObserver(report);
      observer.observe(document.documentElement);
      observer.observe(document.body);
    }
  }

  document.addEventListener('click', function (event) {
    var target = event.target;
    if (!target || typeof target.closest !== 'function') {
      return;
    }
    var anchor = target.closest('a');
    if (anchor) {
      anchor.target = '_blank';
    }
  }, true);

  window.addEventListener('message', function (event) {
    if (event.source !== parent) {
      return;
    }
    var data = event.data;
    if (!data || data.channel !== CONFIG_CHANNEL) {
      return;
    }
    applyWidthKeyword(data.widthContentKeyword);
  });

  window.addEventListener('load', function () {
    report();
    scrollToTarget();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})(${configJson});
`;
}

/**
 * Reads a size report from a message the frame posted.
 *
 * The framed document is untrusted, and its own scripts can post anything, so only a well-formed report with
 * two finite, non-negative sizes is accepted, each capped at {@link MAX_REPORTED_SIZE_IN_PIXELS}.
 *
 * @param data - The message's `data`.
 * @returns The size, or `null` when the message is not a valid size report.
 */
export function parseSizeMessage(data: unknown): IsolatedFrameSize | null {
  if (typeof data !== 'object' || data === null) {
    return null;
  }
  const record = data as Record<string, unknown>;
  if (record['channel'] !== SIZE_MESSAGE_CHANNEL) {
    return null;
  }
  const height = toReportedSize(record['height']);
  const width = toReportedSize(record['width']);
  return height === null || width === null ? null : { height, width };
}

function toReportedSize(value: unknown): null | number {
  return typeof value !== 'number' || !Number.isFinite(value) || value < 0 ? null : Math.min(Math.ceil(value), MAX_REPORTED_SIZE_IN_PIXELS);
}
