import type { CommonArguments } from 'obsidian-integration-testing';

import {
  evalInObsidian,
  pollInObsidian
} from 'obsidian-integration-testing';
import { getTemporaryVault } from 'obsidian-integration-testing/vitest-global-setup-plugin';
import {
  describe,
  expect,
  it
} from 'vitest';

/*
 * Each phase is its own short eval and every wait is a `pollInObsidian` driven from Node, so no single closure
 * comes near the transport's per-eval cap.
 */
const RENDER_TIMEOUT_IN_MILLISECONDS = 30_000;
const RELOAD_TIMEOUT_IN_MILLISECONDS = 10_000;

const FOLDER_PATH = 'embed-html-live-reload';
const HTML_PATH = `${FOLDER_PATH}/page.html`;
const CSS_PATH = `${FOLDER_PATH}/my style.css`;
const NOTE_PATH = `${FOLDER_PATH}/note.md`;
const SCROLL_TOP = 600;
const RED = 'rgb(255, 0, 0)';
const BLUE = 'rgb(0, 0, 255)';

const input = {
  cssPath: CSS_PATH,
  folderPath: FOLDER_PATH,
  htmlPath: HTML_PATH,
  notePath: NOTE_PATH
};

type FrameArguments = CommonArguments & typeof input;

interface FrameState {
  readonly color: string;
  readonly scrollTop: number;
  readonly text: string;
}

interface SetupArguments extends FrameArguments {
  readonly css: string;
  readonly html: string;
  readonly isFileView: boolean;
}

describe('live reload', () => {
  it('should re-render an embed when its HTML file changes', async () => {
    const vaultPath = getTemporaryVault().path;
    await setup({ css: '', html: buildBeforeHtml(), isFileView: false });

    try {
      await pollFrame({ message: 'embed did not render', until: (state) => state.text.includes('BEFORE_MARKER') });

      await evalInObsidian({
        callback: async ({ app, htmlPath }) => {
          await app.vault.adapter.write(htmlPath, '<html><body><div id="probe" style="height: 100px">AFTER_MARKER</div></body></html>');
        },
        input,
        vaultPath
      });

      const state = await pollFrame({ message: 'embed did not re-render', timeoutInMilliseconds: RELOAD_TIMEOUT_IN_MILLISECONDS, until: (result) => result.text.includes('AFTER_MARKER') });
      expect(state.text).toContain('AFTER_MARKER');
    } finally {
      await cleanup();
    }
  });

  it('should re-render an open HTML file view and keep its scroll position', async () => {
    const vaultPath = getTemporaryVault().path;
    await setup({ css: '', html: buildBeforeHtml(), isFileView: true });

    try {
      await pollFrame({ message: 'file view did not render', until: (state) => state.text.includes('BEFORE_MARKER') });

      const scrollTopBefore = await evalInObsidian({
        callback: async ({ app, htmlPath, scrollTop }) => {
          const leaf = app.workspace.getLeavesOfType('html-file-view').find((candidate) => candidate.getViewState().state?.['file'] === htmlPath);
          const iframe = leaf?.view.containerEl.querySelector('iframe');
          const scrollingEl = iframe?.contentDocument?.scrollingElement;
          if (!scrollingEl) {
            return -1;
          }
          scrollingEl.scrollTop = scrollTop;
          const result = scrollingEl.scrollTop;
          await app.vault.adapter.write(htmlPath, '<html><body><div id="probe">AFTER_MARKER</div><div style="height: 5000px"></div></body></html>');
          return result;
        },
        input: { ...input, scrollTop: SCROLL_TOP },
        vaultPath
      });
      expect(scrollTopBefore).toBe(SCROLL_TOP);

      const state = await pollFrame({
        message: 'file view did not re-render at its scroll position',
        timeoutInMilliseconds: RELOAD_TIMEOUT_IN_MILLISECONDS,
        until: (result) => result.text.includes('AFTER_MARKER') && result.scrollTop > 0
      });
      expect(state.scrollTop).toBe(SCROLL_TOP);
    } finally {
      await cleanup();
    }
  });

  it('should re-render an embed when a vault stylesheet it links changes', async () => {
    const vaultPath = getTemporaryVault().path;
    await setup({
      css: '#probe { color: red; }',
      html: '<html><head><link rel="stylesheet" href="my%20style.css"></head><body><div id="probe" style="height: 100px">STYLE_MARKER</div></body></html>',
      isFileView: false
    });

    try {
      await pollFrame({ message: 'embed did not apply its stylesheet', until: (state) => state.color === RED });

      await evalInObsidian({
        callback: async ({ app, cssPath }) => {
          await app.vault.adapter.write(cssPath, '#probe { color: blue; }');
        },
        input,
        vaultPath
      });

      const state = await pollFrame({
        message: 'embed did not re-apply its stylesheet',
        timeoutInMilliseconds: RELOAD_TIMEOUT_IN_MILLISECONDS,
        until: (result) => result.color === BLUE
      });
      expect(state.color).toBe(BLUE);
    } finally {
      await cleanup();
    }
  });

  function buildBeforeHtml(): string {
    return '<html><body><div id="probe" style="height: 100px">BEFORE_MARKER</div><div style="height: 5000px"></div></body></html>';
  }

  async function cleanup(): Promise<void> {
    await evalInObsidian({
      callback: async ({ app, folderPath, htmlPath, notePath }) => {
        for (const leaf of [...app.workspace.getLeavesOfType('markdown'), ...app.workspace.getLeavesOfType('html-file-view')]) {
          const file = leaf.getViewState().state?.['file'];
          if (file === notePath || file === htmlPath) {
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
  }

  interface PollFrameParams {
    readonly message: string;
    readonly timeoutInMilliseconds?: number;
    readonly until: (state: FrameState) => boolean;
  }

  async function pollFrame(params: PollFrameParams): Promise<FrameState> {
    return pollInObsidian({
      input,
      poll: readFrameState,
      timeoutInMilliseconds: params.timeoutInMilliseconds ?? RENDER_TIMEOUT_IN_MILLISECONDS,
      timeoutMessage: params.message,
      until: params.until,
      vaultPath: getTemporaryVault().path
    });
  }

  async function setup(params: Pick<SetupArguments, 'css' | 'html' | 'isFileView'>): Promise<void> {
    await evalInObsidian({
      callback: async ({ app, css, cssPath, folderPath, html, htmlPath, isFileView, notePath }) => {
        const existing = app.vault.getAbstractFileByPath(folderPath);
        if (existing) {
          await app.fileManager.trashFile(existing);
        }
        await app.vault.createFolder(folderPath);
        if (css) {
          await app.vault.create(cssPath, css);
        }
        const htmlFile = await app.vault.create(htmlPath, html);
        const leaf = app.workspace.getLeaf(true);
        if (isFileView) {
          await leaf.openFile(htmlFile);
          return;
        }
        const noteFile = await app.vault.create(notePath, `![[${htmlPath}]]`);
        await leaf.openFile(noteFile, { state: { mode: 'preview' } });
      },
      input: { ...input, ...params },
      vaultPath: getTemporaryVault().path
    });
  }
});

function readFrameState({ app, htmlPath, notePath }: FrameArguments): FrameState {
  const leaf = [...app.workspace.getLeavesOfType('markdown'), ...app.workspace.getLeavesOfType('html-file-view')]
    .find((candidate) => {
      const file = candidate.getViewState().state?.['file'];
      return file === notePath || file === htmlPath;
    });
  const doc = leaf?.view.containerEl.querySelector('iframe')?.contentDocument;
  const probeEl = doc?.getElementById('probe');
  const frameWindow = doc?.defaultView;
  return {
    color: probeEl && frameWindow ? frameWindow.getComputedStyle(probeEl).color : '',
    scrollTop: doc?.scrollingElement?.scrollTop ?? -1,
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- A still-loading iframe can expose a null `document.body`, despite the lib.dom non-null type.
    text: doc?.body?.textContent ?? ''
  };
}
