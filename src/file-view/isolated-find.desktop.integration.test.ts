import type { Modifier } from 'obsidian';
import type { CommonArguments } from 'obsidian-integration-testing';

import {
  evalInObsidian,
  pollInObsidian
} from 'obsidian-integration-testing';
import { getTemporaryVault } from 'obsidian-integration-testing/vitest-global-setup-plugin';
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it
} from 'vitest';

/*
 * Find in the HTML file view while "Isolate HTML files" is on. The parent cannot read the page, so the page itself
 * reports what the frame script painted in it.
 */

const vault = getTemporaryVault();

const HTML_PATH = 'isolated-find-doc.html';
const PROBE = 'embed-html-isolated-find-probe';
const TIMEOUT_IN_MILLISECONDS = 30_000;
const SCENARIO_TIMEOUT_IN_MILLISECONDS = 120_000;

const input = { HTML_PATH, PROBE };

interface FindState extends PageReport {
  readonly count: string;
  readonly isBarOpen: boolean;
  readonly isDocumentReachable: boolean;
}

interface PageKey {
  readonly code: string;
  readonly isCtrlPressed: boolean;
  readonly key: string;
  readonly keyCode: number;
}

interface PageReport {
  readonly current: string;
  readonly frameId: number;
  readonly matchCount: number;
  readonly scrollTop: number;
}

interface ProbeMessage extends PageReport {
  readonly probe?: string;
}

beforeAll(async () => {
  vault.populate({
    [HTML_PATH]: '<html><body><p id="first">apple banana</p><div style="height: 3000px"></div><p>Apple</p><p>pineapple</p>'
      + '<script>'
      + 'var frameId = Math.random();'
      + 'function names(name) { return Array.from(CSS.highlights.get(name) || []).map(String); }'
      + `setInterval(function () { parent.postMessage({ frameId: frameId, current: names("embed-html-find-current").join(), matchCount: names("embed-html-find-match").length, probe: "${PROBE}", scrollTop: document.scrollingElement.scrollTop }, "*"); }, 50);`
      + 'window.addEventListener("focus", function () { getSelection().setBaseAndExtent(document.getElementById("first").firstChild, 6, document.getElementById("first").firstChild, 12); });'
      + '</script></body></html>'
  });
  await setIsolatedAsync(true);
  await evalInObsidian({
    callback: async ({ app, HTML_PATH: htmlPath }) => {
      const file = app.vault.getFileByPath(htmlPath);
      if (!file) {
        throw new Error('The page file is missing');
      }
      const leaf = app.workspace.getLeaf(true);
      await leaf.openFile(file);
      await app.workspace.revealLeaf(leaf);
      app.workspace.setActiveLeaf(leaf, { focus: true });
    },
    input,
    vaultPath: vault.path
  });
});

afterAll(async () => {
  await evalInObsidian({
    callback: ({ app, HTML_PATH: htmlPath }) => {
      for (const leaf of app.workspace.getLeavesOfType('html-file-view')) {
        if (leaf.getViewState().state?.['file'] === htmlPath) {
          leaf.detach();
        }
      }
    },
    input,
    vaultPath: vault.path
  });
  await setIsolatedAsync(false);
});

describe('find in an isolated HTML file view', () => {
  it('should highlight, count and move between the matches, and take Mod+F and Escape pressed inside the page', async () => {
    const initial = await pollFind('the isolated page did not render', () => true);
    expect(initial.isDocumentReachable).toBe(false);

    await press(['f'], ['Mod']);
    await press(['a', 'p', 'p', 'l', 'e', 'Enter']);
    const first = await pollFind('the matches were not painted', (state) => state.count === '1 / 3' && state.current === 'apple');
    expect(first.matchCount).toBe(3);

    await press(['Enter']);
    // The second match sits below a tall block, so moving to it scrolls the page.
    await pollFind('Enter did not move to the next match', (state) => state.count === '2 / 3' && state.current === 'Apple' && state.scrollTop > 0);
    await press(['Enter'], ['Shift']);
    await pollFind('Shift+Enter did not move back', (state) => state.count === '1 / 3' && state.current === 'apple');
    await press(['Enter']);
    await pollFind('Enter did not move on again', (state) => state.count === '2 / 3');

    // A change on disk replaces the frame; the search runs again in the new one, on the same match.
    await evalInObsidian({
      callback: async ({ app, HTML_PATH: htmlPath }) => {
        const content = await app.vault.adapter.read(htmlPath);
        await app.vault.adapter.write(htmlPath, content.replace('<body>', '<body><p>apple</p>'));
      },
      input,
      vaultPath: vault.path
    });
    await pollFind('the reloaded page was not searched', (state) => state.frameId !== initial.frameId && state.count === '2 / 4' && state.matchCount === 4);

    await press(['Escape']);
    await pollFind('Escape did not clear the matches', (state) => !state.isBarOpen && state.matchCount === 0);

    // The page selects `banana` when it takes the keyboard.
    await focusPage();
    await pressInPage({ code: 'KeyF', isCtrlPressed: true, key: 'f', keyCode: 70 });
    await pollFind('Mod+F in the page did not search for the selection', (state) => state.isBarOpen && state.count === '1 / 1' && state.current === 'banana');

    await focusPage();
    await pressInPage({ code: 'Escape', isCtrlPressed: false, key: 'Escape', keyCode: 27 });
    await pollFind('Escape in the page did not close the bar', (state) => !state.isBarOpen && state.matchCount === 0);
  }, SCENARIO_TIMEOUT_IN_MILLISECONDS);
});

async function focusPage(): Promise<void> {
  await evalInObsidian({
    callback: async ({ app, HTML_PATH: htmlPath }) => {
      const leaf = app.workspace.getLeavesOfType('html-file-view').find((candidate) => candidate.getViewState().state?.['file'] === htmlPath);
      const iframeEl = leaf?.view.containerEl.querySelector('iframe');
      iframeEl?.focus();
      iframeEl?.contentWindow?.focus();
      // The page learns of the focus in its own process turn.
      await sleep(200);
    },
    input,
    vaultPath: vault.path
  });
}

async function pollFind(message: string, isDone: (state: FindState) => boolean): Promise<FindState> {
  const state = await pollInObsidian({
    input,
    poll: readFindStateAsync,
    timeoutInMilliseconds: TIMEOUT_IN_MILLISECONDS,
    timeoutMessage: message,
    until: (candidate) => candidate !== null && isDone(candidate),
    vaultPath: vault.path
  });
  if (!state) {
    throw new Error(message);
  }
  return state;
}

async function press(keys: readonly string[], modifiers: readonly Modifier[] = []): Promise<void> {
  await evalInObsidian({
    callback: async ({ keys: keysToPress, lib: { pressKey }, modifiers: heldModifiers }) => {
      for (const key of keysToPress) {
        await pressKey({ key, modifiers: heldModifiers });
      }
    },
    input: { keys, modifiers },
    vaultPath: vault.path
  });
}

// `pressKey` sends to the main frame only. The DevTools protocol sends to the focused frame, as a keyboard does, and an
// isolated frame runs in a process of its own.
async function pressInPage(key: PageKey): Promise<void> {
  await evalInObsidian({
    callback: async ({ key: { code, isCtrlPressed, key: keyName, keyCode } }) => {
      interface ElectronModule {
        readonly remote: ElectronRemote;
      }

      interface ElectronRemote {
        readonly getCurrentWebContents: () => WebContents;
      }

      interface WebContents {
        readonly debugger: WebContentsDebugger;
      }

      interface WebContentsDebugger {
        readonly attach: () => void;
        readonly detach: () => void;
        readonly sendCommand: (method: string, params: unknown) => Promise<unknown>;
      }

      const CTRL_MODIFIER = 2;
      const electron: unknown = window.require('electron');
      const webContentsDebugger = (electron as ElectronModule).remote.getCurrentWebContents().debugger;
      webContentsDebugger.attach();
      try {
        for (const type of ['rawKeyDown', 'keyUp']) {
          await webContentsDebugger.sendCommand('Input.dispatchKeyEvent', {
            code,
            key: keyName,
            modifiers: isCtrlPressed ? CTRL_MODIFIER : 0,
            type,
            windowsVirtualKeyCode: keyCode
          });
        }
      } finally {
        webContentsDebugger.detach();
      }
    },
    input: { key },
    vaultPath: vault.path
  });
}

async function readFindStateAsync({ app, HTML_PATH: htmlPath, PROBE: probe }: CommonArguments & typeof input): Promise<FindState | null> {
  const leaf = app.workspace.getLeavesOfType('html-file-view').find((candidate) => candidate.getViewState().state?.['file'] === htmlPath);
  const viewEl = leaf?.view.containerEl;
  const iframeEl = viewEl?.querySelector('iframe');
  if (!viewEl || !iframeEl) {
    return null;
  }
  // The page reports what it holds every 50 ms.
  const report = await new Promise<null | PageReport>((resolve) => {
    window.addEventListener('message', onMessage);
    const timeoutId = window.setTimeout(() => {
      finish(null);
    }, 1000);

    function finish(result: null | PageReport): void {
      window.clearTimeout(timeoutId);
      window.removeEventListener('message', onMessage);
      resolve(result);
    }

    function onMessage($event: MessageEvent): void {
      const data = $event.data as null | ProbeMessage;
      if (data?.probe === probe && $event.source === iframeEl?.contentWindow) {
        finish(data);
      }
    }
  });
  return report && {
    count: viewEl.querySelector('.embed-html-find-count')?.textContent ?? '',
    current: report.current,
    frameId: report.frameId,
    isBarOpen: viewEl.querySelector('.embed-html-find-bar:not(.embed-html-find-bar-hidden)') !== null,
    isDocumentReachable: iframeEl.contentDocument !== null,
    matchCount: report.matchCount,
    scrollTop: report.scrollTop
  };
}

async function setIsolatedAsync(shouldIsolate: boolean): Promise<void> {
  await evalInObsidian({
    callback: async ({ app, shouldIsolate: shouldIsolateHtmlFiles }) => {
      interface EmbedHtmlSettings {
        // eslint-disable-next-line typescript-dev-toolkit/readonly-interface-members -- Tests reassign this member to configure the fixture.
        shouldIsolateHtmlFiles: boolean;
      }

      interface SettingsCarrier {
        readonly editAndSave: (editor: (settings: EmbedHtmlSettings) => void) => Promise<void>;
        readonly settings: EmbedHtmlSettings;
      }

      function isEmbedHtmlSettings(value: unknown): value is EmbedHtmlSettings {
        return typeof value === 'object' && value !== null
          && typeof (value as Record<string, unknown>)['shouldIsolateHtmlFiles'] === 'boolean';
      }

      // The plugin does not expose its settings publicly; walk its component tree, as the sibling
      // suites in this repo do.
      function isSettingsCarrier(value: Record<string, unknown>): value is Record<string, unknown> & SettingsCarrier {
        return isEmbedHtmlSettings(value['settings']) && typeof value['editAndSave'] === 'function';
      }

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
          const values: unknown[] = [];
          if (Array.isArray(current)) {
            values.push(...current);
          } else if (current instanceof Map) {
            values.push(...current.values());
          } else {
            for (const [key, value] of Object.entries(record)) {
              if (!block.has(key)) {
                values.push(value);
              }
            }
          }
          for (const value of values) {
            if (value !== null && (typeof value === 'object' || typeof value === 'function')) {
              queue.push(value);
            }
          }
        }
        return null;
      }

      const settingsComponent = findSettingsComponent();
      if (!settingsComponent) {
        throw new Error('settings component not found');
      }

      await settingsComponent.editAndSave((settings) => {
        settings.shouldIsolateHtmlFiles = shouldIsolateHtmlFiles;
      });
    },
    input: { shouldIsolate },
    vaultPath: vault.path
  });
}
