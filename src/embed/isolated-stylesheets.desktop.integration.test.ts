import type { MarkdownView } from 'obsidian';

import { createServer } from 'node:http';
import { evalInObsidian } from 'obsidian-integration-testing';
import { getTemporaryVault } from 'obsidian-integration-testing/vitest-global-setup-plugin';
import {
  describe,
  expect,
  it
} from 'vitest';

/*
 * What a stylesheet reference may bring into an isolated frame.
 *
 * The parent reads stylesheets with Obsidian's rights and places their text where the untrusted page's scripts can read
 * it. So a vault reference must name a `.css` file, and a remote one must be a stylesheet its server lets any site read.
 * Desktop only: the Android emulator does not reach the host's loopback interface.
 */

const vault = getTemporaryVault();

const DIRECTORY = 'isolation-stylesheets';
const NOTE_PATH = `${DIRECTORY}/note.md`;
const PROBE = 'embed-html-isolation-stylesheets-probe';
const SCENARIO_TIMEOUT_IN_MILLISECONDS = 120_000;
const ANY_AVAILABLE_PORT = 0;
const LOOPBACK_HOST = '127.0.0.1';
const OK_STATUS = 200;
const OPEN_PATH = '/open.css';
const OPEN_TEXT_PATH = '/open-text.css';
const CLOSED_PATH = '/closed.css';

describe('isolated stylesheets', () => {
  it('should load vault and openly shared stylesheets, and nothing else', async () => {
    const server = createServer((request, response) => {
      response.writeHead(OK_STATUS, {
        'Content-Type': request.url === OPEN_TEXT_PATH ? 'text/plain' : 'text/css',
        ...(request.url !== CLOSED_PATH && { 'Access-Control-Allow-Origin': '*' })
      });
      response.end(request.url === OPEN_PATH ? 'h2 { color: rgb(0, 0, 255); }' : '.remote-secret {}');
    });

    try {
      await new Promise<void>((resolve) => {
        server.listen(ANY_AVAILABLE_PORT, LOOPBACK_HOST, resolve);
      });
      const address = server.address();
      const origin = `http://${LOOPBACK_HOST}:${String(address === null || typeof address === 'string' ? 0 : address.port)}`;

      vault.populate({
        [`${DIRECTORY}/assets/imported.json`]: '{ "json": "json-secret" }',
        [`${DIRECTORY}/assets/main.css`]: '@import "imported.json"; h1 { color: rgb(255, 0, 0); }',
        [`${DIRECTORY}/page.html`]: '<html><head><link rel="stylesheet" href="assets/main.css"><link rel="stylesheet" href="note.md">'
          + `<link rel="stylesheet" href="${origin}${OPEN_PATH}"><link rel="stylesheet" href="${origin}${OPEN_TEXT_PATH}">`
          + `<link rel="stylesheet" href="${origin}${CLOSED_PATH}"><style>@import "private.md";</style></head><body><h1>1</h1><h2>2</h2>`
          + '<script>window.addEventListener("load", function () {'
          + 'function has(name) { return document.documentElement.outerHTML.includes(name + "-" + "secret"); }'
          + 'function color(name) { return getComputedStyle(document.querySelector(name)).color; }'
          + `parent.postMessage({ json: has("json"), note: has("note"), private: has("private"), probe: "${PROBE}", remote: has("remote"), `
          + 'remoteColor: color("h2"), vaultColor: color("h1") }, "*");'
          + '});</script></body></html>',
        [`${DIRECTORY}/private.md`]: 'private-secret',
        [NOTE_PATH]: `note-secret\n\n![[${DIRECTORY}/page.html]]\n`
      });

      const result = await evalInObsidian({
        async callback({ app, lib: { waitUntil }, NOTE_PATH: notePath, PROBE: probe }) {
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
              predicate: () => report !== null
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
        input: { NOTE_PATH, PROBE },
        vaultPath: vault.path
      });

      expect(result.error).toBeNull();
      expect(result.report).toEqual({
        json: false,
        note: false,
        private: false,
        probe: PROBE,
        remote: false,
        remoteColor: 'rgb(0, 0, 255)',
        vaultColor: 'rgb(255, 0, 0)'
      });
    } finally {
      await new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
      });
    }
  }, SCENARIO_TIMEOUT_IN_MILLISECONDS);
});
