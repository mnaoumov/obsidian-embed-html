import type { MarkdownView } from 'obsidian';

import { evalInObsidian } from 'obsidian-integration-testing';
import { getTemporaryVault } from 'obsidian-integration-testing/vitest-global-setup-plugin';
import {
  beforeAll,
  describe,
  expect,
  it
} from 'vitest';

/*
 * A page wider than its frame must be reachable: the frame's own horizontal scrollbar has to be on screen.
 *
 * The wide page joins every word of a paragraph with `&nbsp;`, as the RTF converters behind court-registry pages
 * do, so a paragraph is one unbreakable line far wider than the embed. The frame scrolls it on both axes by
 * itself; what hid the horizontal scrollbar was the frame being taller than its container. With the "Open in
 * external browser" button above it, a `height: 100%` frame overflowed the container by the button's height, so
 * the frame's bottom edge, with that scrollbar, fell outside the box, and a hover popover, which clips, cut it off.
 */

const vault = getTemporaryVault();

const NOTE_PATH = 'wide-content-note.md';
const HTML_PATH = 'wide-content-doc.html';
const FIT_NOTE_PATH = 'fit-content-note.md';
const FIT_HTML_PATH = 'fit-content-doc.html';
const FIT_CONTENT_HEIGHT_IN_PIXELS = 486;
const LINK_NOTE_PATH = 'wide-content-link-note.md';
const SCENARIO_TIMEOUT_IN_MILLISECONDS = 120_000;
const WIDE_PARAGRAPH = Array.from({ length: 80 }, (_, index) => `word${String(index)}`).join('&nbsp;');

type EmbedMetrics = Awaited<ReturnType<typeof measureEmbedAsync>>;

interface MeasureEmbedParams {
  readonly isHover: boolean;
  readonly notePath: string;
  readonly scale?: number;
}

beforeAll(() => {
  vault.populate({
    [FIT_HTML_PATH]: `<!doctype html><html><body style="margin: 0"><div style="height: ${String(FIT_CONTENT_HEIGHT_IN_PIXELS)}px">Doc</div></body></html>`,
    [FIT_NOTE_PATH]: `# Note\n\n![[${FIT_HTML_PATH}|height: fit-content]]\n`,
    [HTML_PATH]: `<html><body>${Array.from({ length: 40 }, () => `<p>${WIDE_PARAGRAPH}</p>`).join('')}</body></html>`,
    [LINK_NOTE_PATH]: `# Note\n\n[[${HTML_PATH}]]\n`,
    [NOTE_PATH]: `# Note\n\n![[${HTML_PATH}]]\n`
  });
});

describe('frame inside its container', () => {
  it('should keep the frame of a wide page inside its container, so its horizontal scrollbar stays visible', async () => {
    const result = await measureEmbedAsync({ isHover: false, notePath: NOTE_PATH });
    expectFrameInsideContainer(result);
    expectHorizontalScrollbar(result);
  }, SCENARIO_TIMEOUT_IN_MILLISECONDS);

  it('should keep the frame of a wide page inside a hover popover, so its horizontal scrollbar stays visible', async () => {
    const result = await measureEmbedAsync({ isHover: true, notePath: LINK_NOTE_PATH });
    expectFrameInsideContainer(result);
    expectHorizontalScrollbar(result);
  }, SCENARIO_TIMEOUT_IN_MILLISECONDS);

  it.each([0.5, 1, 2])('should fit the page below the button at an ancestor scale of %s', async (scale) => {
    const result = await measureEmbedAsync({ isHover: false, notePath: FIT_NOTE_PATH, scale });
    expectFrameInsideContainer(result);
    expect(result.buttonBottom).not.toBeNull();
    expect(result.iframeScale).toBeCloseTo(scale);
    // A Canvas zoom changes the button's screen height, but the frame still needs exactly the page's layout
    // height. A short frame scrolls, and a tall one adds blank space that scrollHeight alone cannot detect.
    expect(result.frameClientHeight).toBeGreaterThanOrEqual(FIT_CONTENT_HEIGHT_IN_PIXELS);
    expect(result.frameClientHeight).toBeLessThanOrEqual(FIT_CONTENT_HEIGHT_IN_PIXELS + 1);
    expect(result.scrollingScrollHeight).toBeLessThanOrEqual((result.scrollingClientHeight ?? 0) + 1);
  }, SCENARIO_TIMEOUT_IN_MILLISECONDS);
});

function expectFrameInsideContainer(result: EmbedMetrics): void {
  expect(result.error).toBeNull();
  // The button sits above the frame, not over it.
  expect(result.iframeTop).toBeGreaterThanOrEqual((result.buttonBottom ?? 0) - 1);
  // The frame ends inside its container, and inside whatever clips it, so its bottom edge, where the horizontal
  // scrollbar is, is never cut off.
  expect(result.iframeBottom).toBeLessThanOrEqual((result.containerBottom ?? 0) + 1);
  expect(result.iframeBottom).toBeLessThanOrEqual((result.clipBottom ?? 0) + 1);
}

function expectHorizontalScrollbar(result: EmbedMetrics): void {
  // The page is wider than the frame, so it overflows horizontally...
  expect(result.frameScrollWidth).toBeGreaterThan(result.frameClientWidth ?? 0);
  // ...and the frame shows a horizontal scrollbar: the viewport is taller than the area left for the content.
  expect(result.frameInnerHeight).toBeGreaterThan(result.scrollingClientHeight ?? 0);
}

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- The return type is the callback's, which `EmbedMetrics` derives from.
async function measureEmbedAsync(params: MeasureEmbedParams) {
  return evalInObsidian({
    async callback({ app, IS_HOVER: isHover, lib: { waitUntil }, NOTE_PATH: notePath, TRANSFORM: transform }) {
      const MEASUREMENT_SETTLE_IN_MILLISECONDS = 500;

      interface EmbedHtmlSettings {
        // eslint-disable-next-line typescript-dev-toolkit/readonly-interface-members -- Tests reassign this member to configure the fixture.
        shouldShowOpenInExternalBrowserButton: boolean;
      }

      interface SettingsCarrier {
        readonly editAndSave: (editor: (settings: EmbedHtmlSettings) => void) => Promise<void>;
        readonly settings: EmbedHtmlSettings;
      }

      function isSettingsCarrier(value: Record<string, unknown>): value is Record<string, unknown> & SettingsCarrier {
        const settings = value['settings'];
        return typeof settings === 'object' && settings !== null
          && typeof (settings as Record<string, unknown>)['shouldShowOpenInExternalBrowserButton'] === 'boolean'
          && typeof value['editAndSave'] === 'function';
      }

      // The plugin does not expose its settings publicly; walk its component tree, as the sibling suites do.
      function findSettingsComponent(): null | SettingsCarrier {
        const block = new Set(['app', 'containerEl', 'dom', 'metadataCache', 'plugins', 'vault', 'workspace']);
        const seen = new Set<unknown>();
        const queue: unknown[] = [app.plugins.getPlugin('embed-html')];
        let budget = 12_000;
        while (queue.length > 0 && budget-- > 0) {
          const current = queue.shift();
          if (current === null || (typeof current !== 'object' && typeof current !== 'function') || seen.has(current)) {
            continue;
          }
          seen.add(current);
          const record = current as Record<string, unknown>;
          if (isSettingsCarrier(record)) {
            return record;
          }
          let values: unknown[];
          if (Array.isArray(current)) {
            values = current;
          } else if (current instanceof Map) {
            values = [...current.values()];
          } else {
            values = Object.entries(record).filter(([key]) => !block.has(key)).map(([, value]) => value);
          }
          for (const value of values) {
            if (value !== null && (typeof value === 'object' || typeof value === 'function')) {
              queue.push(value);
            }
          }
        }
        return null;
      }

      function findIframe(viewEl: HTMLElement): HTMLIFrameElement | null {
        return isHover
          ? activeDocument.body.querySelector<HTMLIFrameElement>(':scope .hover-popover iframe')
          : viewEl.querySelector<HTMLIFrameElement>(':scope .markdown-preview-view .internal-embed iframe');
      }

      const settingsComponent = findSettingsComponent();
      if (!settingsComponent) {
        return { error: 'settings component not found' };
      }

      const isOriginalShouldShowOpenInExternalBrowserButton = settingsComponent.settings.shouldShowOpenInExternalBrowserButton;
      let openedLeaf: null | ReturnType<typeof app.workspace.getLeaf> = null;

      try {
        await settingsComponent.editAndSave((settings) => {
          settings.shouldShowOpenInExternalBrowserButton = true;
        });

        const noteFile = app.vault.getFileByPath(notePath);
        if (!noteFile) {
          return { error: 'note not found' };
        }

        const leaf = app.workspace.getLeaf(true);
        openedLeaf = leaf;
        // Apply the same transform as a zoomed Canvas before the embed takes its first measurement.
        leaf.containerEl.setCssStyles({ transform, transformOrigin: 'top left' });
        await leaf.openFile(noteFile);
        await app.workspace.revealLeaf(leaf);
        const markdownView = leaf.view as MarkdownView;
        await markdownView.setState({ mode: 'preview' }, { history: false });

        if (isHover) {
          function findLink(): HTMLElement | null {
            return markdownView.containerEl.querySelector<HTMLElement>(':scope .markdown-preview-view a.internal-link');
          }
          await waitUntil({
            message: 'the link to the page did not render',
            predicate: () => findLink() !== null
          });
          const targetEl = findLink();
          if (!targetEl) {
            return { error: 'link not found' };
          }
          const rect = targetEl.getBoundingClientRect();
          // Page preview opens a popover for a `hover-link` from reading view without a modifier key.
          app.workspace.trigger('hover-link', {
            event: new MouseEvent('mouseover', { clientX: rect.left + 1, clientY: rect.top + 1 }),
            hoverParent: markdownView,
            linktext: targetEl.dataset['href'] ?? '',
            source: 'preview',
            sourcePath: notePath,
            targetEl
          });
        }

        // `querySelector('body')` rather than `.body`: a popover's frame can be found while its document has no
        // body yet, and `document.body` is then `null` although its type says otherwise.
        await waitUntil({
          message: 'the page did not load into the embed',
          predicate: () => (findIframe(markdownView.containerEl)?.contentDocument?.querySelector('body')?.childElementCount ?? 0) > 0
        });

        // A content-fit height is measured by a `ResizeObserver` after the load, and a popover positions itself;
        // let both settle.
        await sleep(MEASUREMENT_SETTLE_IN_MILLISECONDS);

        const iframeEl = findIframe(markdownView.containerEl);
        const containerEl = iframeEl?.parentElement;
        const iframeDoc = iframeEl?.contentDocument;
        if (!iframeEl || !containerEl || !iframeDoc) {
          return { error: 'embed not found' };
        }

        const clipEl = isHover ? iframeEl.closest('.hover-popover') : containerEl;
        const iframeRect = iframeEl.getBoundingClientRect();
        const scrollingEl = iframeDoc.scrollingElement ?? iframeDoc.documentElement;
        const frameWin = iframeDoc.defaultView;
        const buttonEl = containerEl.querySelector('button');

        return {
          buttonBottom: buttonEl?.getBoundingClientRect().bottom ?? null,
          clipBottom: clipEl?.getBoundingClientRect().bottom ?? null,
          containerBottom: containerEl.getBoundingClientRect().bottom,
          error: null,
          frameClientHeight: iframeEl.clientHeight,
          frameClientWidth: scrollingEl.clientWidth,
          frameInnerHeight: frameWin?.innerHeight ?? 0,
          frameScrollWidth: scrollingEl.scrollWidth,
          iframeBottom: iframeRect.bottom,
          iframeScale: iframeRect.height / iframeEl.offsetHeight,
          iframeTop: iframeRect.top,
          scrollingClientHeight: scrollingEl.clientHeight,
          scrollingScrollHeight: scrollingEl.scrollHeight
        };
      } finally {
        activeDocument.querySelectorAll('.hover-popover').forEach((popoverEl) => {
          popoverEl.remove();
        });
        openedLeaf?.detach();
        await settingsComponent.editAndSave((settings) => {
          settings.shouldShowOpenInExternalBrowserButton = isOriginalShouldShowOpenInExternalBrowserButton;
        });
      }
    },
    input: {
      IS_HOVER: params.isHover,
      NOTE_PATH: params.notePath,
      TRANSFORM: params.scale === undefined ? '' : `scale(${String(params.scale)})`
    },
    vaultPath: vault.path
  });
}
