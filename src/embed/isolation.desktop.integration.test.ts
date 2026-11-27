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
 * The "Isolate HTML files" setting: a vault embed framed with `sandbox` and no `allow-same-origin`.
 *
 * The page probes its own reach and posts what it found to the parent, because the parent can no longer
 * read an isolated frame's document — which is the point being tested. It also reports the effect of a
 * linked vault stylesheet, which the parent inlines before framing, and the embed's `fit-content` height
 * shows the `postMessage` size channel works.
 *
 * Measured on desktop, and documented rather than asserted: under the opaque origin Obsidian's
 * `app://` resource host serves nothing to the frame, so a vault-relative `<img>` or `<script src>` fails to
 * load in this mode while it loads with the setting off.
 */

const vault = getTemporaryVault();

const NOTE_PATH = 'isolation-note.md';
const HTML_PATH = 'isolation-doc.html';
const CSS_PATH = 'isolation-doc.css';
const CONTENT_HEIGHT_IN_PIXELS = 777;
const SCENARIO_TIMEOUT_IN_MILLISECONDS = 120_000;
const PROBE = 'embed-html-isolation-probe';

beforeAll(() => {
  vault.populate({
    [CSS_PATH]: 'body { background-color: rgb(1, 2, 3); }',
    [HTML_PATH]: `<html><head><link rel="stylesheet" href="${CSS_PATH}"></head><body>`
      + `<div style="height: ${String(CONTENT_HEIGHT_IN_PIXELS)}px">tall</div>`
      + '<script>'
      + 'var appReach; try { appReach = typeof parent.app; } catch (e) { appReach = "blocked"; }'
      + 'var requireReach = typeof require;'
      + `window.addEventListener("load", function () { parent.postMessage({ appReach: appReach, background: getComputedStyle(document.body).backgroundColor, origin: String(location.origin), probe: "${PROBE}", requireReach: requireReach }, "*"); });`
      + '</script></body></html>',
    [NOTE_PATH]: `# Note\n\n![[${HTML_PATH}|height: fit-content]]\n`
  });
});

describe('isolated vault embeds', () => {
  it('should keep the page away from Obsidian while its stylesheets, inline scripts and sizing still work', async () => {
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

          const embedEl = markdownView.containerEl.querySelector<HTMLElement>(':scope .markdown-preview-view .internal-embed');
          const iframeEl = embedEl?.querySelector('iframe') ?? null;

          await waitUntil({
            message: 'the embed height was not fitted to the content',
            predicate: () => parseInt(embedEl?.style.height ?? '', 10) >= 700
          });

          return {
            contentDocumentIsNull: iframeEl?.contentDocument === null,
            embedHeight: parseInt(embedEl?.style.height ?? '', 10),
            error: null,
            report,
            sandbox: iframeEl?.getAttribute('sandbox') ?? null
          };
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
    expect(result.sandbox).toContain('allow-scripts');
    expect(result.sandbox).not.toContain('allow-same-origin');
    expect(result.contentDocumentIsNull).toBe(true);
    expect(result.report).toMatchObject({
      appReach: 'blocked',
      background: 'rgb(1, 2, 3)',
      origin: 'null',
      requireReach: 'undefined'
    });
    expect(result.embedHeight).toBeGreaterThanOrEqual(CONTENT_HEIGHT_IN_PIXELS);
    expect(result.embedHeight).toBeLessThan(CONTENT_HEIGHT_IN_PIXELS + 100);
  }, SCENARIO_TIMEOUT_IN_MILLISECONDS);
});
