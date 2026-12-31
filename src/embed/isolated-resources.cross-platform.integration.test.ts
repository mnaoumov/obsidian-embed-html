import type { MarkdownView } from 'obsidian';

import { evalInObsidian } from 'obsidian-integration-testing';
import { getTemporaryVault } from 'obsidian-integration-testing/vitest-global-setup-plugin';
import {
  describe,
  expect,
  it
} from 'vitest';

/*
 * Vault images, scripts and fonts in an isolated frame.
 *
 * Obsidian's resource host serves nothing to an opaque-origin document, so the parent turns each vault
 * reference into a `data:` URL before framing. Only the real app has that host; the page reports what it loaded.
 * The second image names a note, which the page must not be given.
 *
 * The files are created through the vault, never pushed to the device: on a CI emulator Obsidian did not notice
 * pushed files within five seconds.
 */

const vault = getTemporaryVault();

const DIRECTORY = 'isolation-resources';
const NOTE_PATH = `${DIRECTORY}/note.md`;
const PROBE = 'embed-html-isolation-resources-probe';
const REPORT_TIMEOUT_IN_MILLISECONDS = 20_000;
const SCENARIO_TIMEOUT_IN_MILLISECONDS = 120_000;

function buildSvg(width: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="5"></svg>`;
}

const FILES: Record<string, string> = {
  [`${DIRECTORY}/assets/a b.svg`]: buildSvg(7),
  [`${DIRECTORY}/assets/bg.svg`]: buildSvg(9),
  [`${DIRECTORY}/assets/deferred.js`]: 'window.deferredSawBody = document.body !== null;',
  [`${DIRECTORY}/assets/main.css`]: 'body { background-image: url("bg.svg"); }',
  [`${DIRECTORY}/assets/plain.js`]: 'window.plainText = "</script>";',
  [`${DIRECTORY}/page.html`]: '<html><head><link rel="stylesheet" href="assets/main.css">'
    + '<script src="assets/plain.js"></script><script defer src="assets/deferred.js"></script></head><body>'
    + '<img id="image" src="assets/a b.svg"><img id="set" srcset="assets/a%20b.svg 1x"><img id="secret" src="../isolation-resources/note.md">'
    + '<script>window.addEventListener("load", function () {'
    + 'var background = getComputedStyle(document.body).backgroundImage;'
    + 'var el = new Image();'
    + 'el.onload = el.onerror = function () { parent.postMessage({ background: el.naturalWidth, deferredSawBody: window.deferredSawBody, '
    + 'image: document.getElementById("image").naturalWidth, plainText: window.plainText, '
    + `probe: "${PROBE}", secret: document.getElementById("secret").getAttribute("src"), set: document.getElementById("set").naturalWidth }, "*"); };`
    + 'el.src = background.slice(5, -2);'
    + '});</script></body></html>',
  [NOTE_PATH]: `# Note\n\n![[${DIRECTORY}/page.html]]\n`
};

describe('isolated vault resources', () => {
  it('should load the vault images and scripts the page names, and not a note', async () => {
    const result = await evalInObsidian({
      async callback({ app, DIRECTORY: directory, FILES: files, lib: { waitUntil }, NOTE_PATH: notePath, PROBE: probe, REPORT_TIMEOUT_IN_MILLISECONDS: timeoutInMilliseconds }) {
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
          return { error: 'settings component not found' };
        }

        const isOriginalShouldIsolate = settingsComponent.settings.shouldIsolateHtmlFiles;
        let openedLeaf: null | ReturnType<typeof app.workspace.getLeaf> = null;
        let report: null | Record<string, unknown> = null;
        function onMessage($event: MessageEvent): void {
          const data = $event.data as unknown;
          if (typeof data === 'object' && data !== null && (data as Record<string, unknown>)['probe'] === probe) {
            report = data as Record<string, unknown>;
          }
        }
        window.addEventListener('message', onMessage);

        try {
          await settingsComponent.editAndSave((settings) => {
            settings.shouldIsolateHtmlFiles = true;
          });

          await app.vault.createFolder(directory);
          await app.vault.createFolder(`${directory}/assets`);
          for (const [path, content] of Object.entries(files)) {
            await app.vault.create(path, content);
          }
          const noteFile = app.vault.getFileByPath(notePath);
          if (!noteFile) {
            return { error: 'note not found' };
          }

          const leaf = app.workspace.getLeaf(true);
          openedLeaf = leaf;
          await leaf.openFile(noteFile);
          // Reveal before waiting: several suites share one Obsidian, so another may have left the
          // workspace focused elsewhere and this view would never render.
          await app.workspace.revealLeaf(leaf);
          const markdownView = leaf.view as MarkdownView;
          await markdownView.setState({ mode: 'preview' }, { history: false });

          await waitUntil({
            message: 'the isolated page did not report its probe',
            predicate: () => report !== null,
            timeoutInMilliseconds
          });

          return { error: null, report };
        } finally {
          window.removeEventListener('message', onMessage);
          openedLeaf?.detach();
          await settingsComponent.editAndSave((settings) => {
            settings.shouldIsolateHtmlFiles = isOriginalShouldIsolate;
          });
        }
      },
      input: { DIRECTORY, FILES, NOTE_PATH, PROBE, REPORT_TIMEOUT_IN_MILLISECONDS },
      vaultPath: vault.path
    });

    expect(result.error).toBeNull();
    expect(result.report).toMatchObject({
      background: 9,
      deferredSawBody: true,
      image: 7,
      plainText: '</script>',
      secret: '../isolation-resources/note.md',
      set: 7
    });
  }, SCENARIO_TIMEOUT_IN_MILLISECONDS);
});
