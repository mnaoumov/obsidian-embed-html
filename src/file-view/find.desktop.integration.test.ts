import type { Modifier } from 'obsidian';
import type { CommonArguments } from 'obsidian-integration-testing';

import {
  evalInObsidian,
  pollInObsidian
} from 'obsidian-integration-testing';
import { getTemporaryVault } from 'obsidian-integration-testing/vitest-global-setup-plugin';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it
} from 'vitest';

const TIMEOUT_IN_MILLISECONDS = 30_000;
const FOLDER_PATH = 'embed-html-find';
const HTML_PATH = `${FOLDER_PATH}/page.html`;
const HTML = '<html><body><p>apple banana</p><div style="height: 3000px"></div><p>Apple</p><p>pineapple</p><script>var apple = 1;</script></body></html>';

const input = {
  folderPath: FOLDER_PATH,
  html: HTML,
  htmlPath: HTML_PATH
};

type FindArguments = CommonArguments & typeof input;

interface FindState extends FrameFindState {
  readonly count: string;
  readonly isBarOpen: boolean;
}

interface FrameFindState {
  readonly currentText: string;
  readonly frameText: string;
  readonly matchCount: number;
  readonly scrollTop: number;
}

describe('find in the HTML file view', () => {
  beforeEach(async () => {
    await evalInObsidian({
      callback: async ({ app, folderPath, html, htmlPath }) => {
        const existing = app.vault.getAbstractFileByPath(folderPath);
        if (existing) {
          await app.fileManager.trashFile(existing);
        }
        await app.vault.createFolder(folderPath);
        const file = await app.vault.create(htmlPath, html);
        const leaf = app.workspace.getLeaf(true);
        await leaf.openFile(file);
        app.workspace.setActiveLeaf(leaf, { focus: true });
      },
      input,
      vaultPath: getTemporaryVault().path
    });
    await pollFind('the file view did not render', (state) => state.frameText.includes('pineapple'));
  });

  afterEach(async () => {
    await evalInObsidian({
      callback: async ({ app, folderPath, htmlPath }) => {
        for (const leaf of app.workspace.getLeavesOfType('html-file-view')) {
          if (leaf.getViewState().state?.['file'] === htmlPath) {
            leaf.detach();
          }
        }
        const folder = app.vault.getAbstractFileByPath(folderPath);
        if (folder) {
          await app.fileManager.trashFile(folder);
        }
      },
      input,
      vaultPath: getTemporaryVault().path
    });
  });

  it('should open on Mod+F, highlight and count the matches in the rendered page and move between them', async () => {
    await evalInObsidian({
      callback: async ({ lib: { pressKey } }) => {
        await pressKey({ key: 'f', modifiers: ['Mod'] });
        for (const key of 'apple') {
          await pressKey({ key });
        }
        await pressKey({ key: 'Enter' });
      },
      input,
      vaultPath: getTemporaryVault().path
    });

    // The script's `apple` is not rendered, so only the three visible ones count.
    const first = await pollFind('the matches were not painted', (state) => state.count === '1 / 3');
    expect(first.matchCount).toBe(3);
    expect(first.currentText).toBe('apple');

    await pressInBar(['Enter']);
    const second = await pollFind('Enter did not move to the next match', (state) => state.count === '2 / 3');
    expect(second.currentText).toBe('Apple');
    // The second match sits below a tall block, so moving to it scrolls the page.
    expect(second.scrollTop).toBeGreaterThan(0);

    await pressInBar(['Enter'], ['Shift']);
    await pollFind('Shift+Enter did not move back', (state) => state.count === '1 / 3');

    await pressInBar(['Escape']);
    const closed = await pollFind('Escape did not close the bar', (state) => !state.isBarOpen);
    expect(closed.matchCount).toBe(0);
  });

  it('should start the query text after the search icon', async () => {
    await evalInObsidian({
      callback: async ({ lib: { pressKey } }) => {
        await pressKey({ key: 'f', modifiers: ['Mod'] });
      },
      input,
      vaultPath: getTemporaryVault().path
    });
    await pollFind('Mod+F did not open the bar', (state) => state.isBarOpen);

    const { iconRight, textLeft } = await evalInObsidian({
      callback: ({ app, htmlPath }) => {
        const leaf = app.workspace.getLeavesOfType('html-file-view').find((candidate) => candidate.getViewState().state?.['file'] === htmlPath);
        const barEl = leaf?.view.containerEl.querySelector('.embed-html-find-bar');
        const iconEl = barEl?.querySelector('.embed-html-find-field-icon');
        const inputEl = barEl?.querySelector('.embed-html-find-input');
        if (!iconEl || !inputEl) {
          throw new Error('The find bar is not rendered');
        }
        return {
          iconRight: iconEl.getBoundingClientRect().right,
          textLeft: inputEl.getBoundingClientRect().left + Number.parseFloat(getComputedStyle(inputEl).paddingLeft)
        };
      },
      input,
      vaultPath: getTemporaryVault().path
    });

    expect(iconRight).toBeGreaterThan(0);
    expect(textLeft).toBeGreaterThan(iconRight);
  });

  it('should open on Mod+F pressed inside the page, searching for the selected text', async () => {
    await evalInObsidian({
      callback: async ({ app, htmlPath, lib: { pressKey } }) => {
        const leaf = app.workspace.getLeavesOfType('html-file-view').find((candidate) => candidate.getViewState().state?.['file'] === htmlPath);
        const iframeEl = leaf?.view.containerEl.querySelector('iframe');
        const doc = iframeEl?.contentDocument;
        const textNode = doc?.querySelector('p')?.firstChild;
        if (!iframeEl || !doc || !textNode) {
          throw new Error('The page is not reachable');
        }
        // The page takes the keyboard, as it does once it is clicked.
        iframeEl.focus();
        iframeEl.contentWindow?.focus();
        const range = doc.createRange();
        range.setStart(textNode, 'apple '.length);
        range.setEnd(textNode, 'apple banana'.length);
        doc.getSelection()?.removeAllRanges();
        doc.getSelection()?.addRange(range);
        await pressKey({ key: 'f', modifiers: ['Mod'] });
      },
      input,
      vaultPath: getTemporaryVault().path
    });

    const state = await pollFind('Mod+F in the page did not search for the selection', (result) => result.count === '1 / 1');
    expect(state.isBarOpen).toBe(true);
    expect(state.currentText).toBe('banana');
  });

  it('should search the page again after it reloads', async () => {
    await evalInObsidian({
      callback: async ({ app, htmlPath, lib: { pressKey } }) => {
        await pressKey({ key: 'f', modifiers: ['Mod'] });
        for (const key of 'apple') {
          await pressKey({ key });
        }
        await pressKey({ key: 'Enter' });
        await app.vault.adapter.write(htmlPath, '<html><body><p>apple</p><p>apple</p><p>apple</p><p>apple</p></body></html>');
      },
      input,
      vaultPath: getTemporaryVault().path
    });

    const state = await pollFind('the reloaded page was not searched again', (result) => result.count === '1 / 4');
    expect(state.matchCount).toBe(4);
  });
});
async function pollFind(message: string, isDone: (state: FindState) => boolean): Promise<FindState> {
  return pollInObsidian({
    input,
    poll: readFindState,
    timeoutInMilliseconds: TIMEOUT_IN_MILLISECONDS,
    timeoutMessage: message,
    until: isDone,
    vaultPath: getTemporaryVault().path
  });
}

async function pressInBar(keys: readonly string[], modifiers: readonly Modifier[] = []): Promise<void> {
  await evalInObsidian({
    callback: async ({ keys: keysToPress, lib: { pressKey }, modifiers: heldModifiers }) => {
      for (const key of keysToPress) {
        await pressKey({ key, modifiers: heldModifiers });
      }
    },
    input: { ...input, keys, modifiers },
    vaultPath: getTemporaryVault().path
  });
}

function readFindState({ app, htmlPath }: FindArguments): FindState {
  const leaf = app.workspace.getLeavesOfType('html-file-view').find((candidate) => candidate.getViewState().state?.['file'] === htmlPath);
  const containerEl = leaf?.view.containerEl;
  const barEl = containerEl?.querySelector('.embed-html-find-bar');
  const doc = containerEl?.querySelector('iframe')?.contentDocument ?? null;
  return {
    count: barEl?.querySelector('.embed-html-find-count')?.textContent ?? '',
    ...readFrameState(doc),
    isBarOpen: !!barEl && !barEl.classList.contains('embed-html-find-bar-hidden')
  };

  function readFrameState(frameDoc: Document | null): FrameFindState {
    const highlights = frameDoc?.defaultView?.CSS.highlights;
    const [currentRange] = highlights?.get('embed-html-find-current') ?? [];
    return {
      // The highlights hold only the ranges the find bar made, which are live Ranges.
      currentText: (currentRange as Range | undefined)?.toString() ?? '',
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- A still-loading iframe can expose a null `document.body`, despite the lib.dom non-null type.
      frameText: frameDoc?.body?.textContent ?? '',
      matchCount: highlights?.get('embed-html-find-match')?.size ?? 0,
      scrollTop: frameDoc?.scrollingElement?.scrollTop ?? -1
    };
  }
}
