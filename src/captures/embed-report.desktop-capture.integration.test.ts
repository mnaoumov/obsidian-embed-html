/**
 * @file
 *
 * Records the README's hero film: `![[report.html]]` typed into a note in Live Preview, the link suggestion
 * picked, and the HTML report rendering in place once the caret leaves the line.
 *
 * It writes PNG frames and a manifest into `demo-films/embed-report/` through `startFilm()`, and
 * `npm run capture:films` then encodes them into `images/films/` with `encode-demo-films`. The frames are
 * ignored by git; the GIF, the MP4 and the poster are committed.
 *
 * **The film ends on the frame it began with**, so the GIF does not jump when it repeats: the last step
 * puts the note's text and caret back and shoots again. `encode-demo-films --loop=fail` refuses the film
 * otherwise.
 *
 * **Every key is a trusted `pressKey`**: the film shows Obsidian's own link suggestion reacting to typing,
 * which an assigned editor value would never open.
 *
 * Excluded from `npm run test:integration` by its file name, and routed by file to the
 * `capture-films:desktop` project in `scripts/vitest-config.ts`.
 */

import { startFilm } from '@mnaoumov/obsidian-dev-toolkit/demo-films/film-recorder';
import { join } from 'node:path';
import process from 'node:process';
import {
  applyObsidianTheme,
  captureObsidianScreenshot,
  evalInObsidian,
  pollInObsidian,
  readPngDimensions
} from 'obsidian-integration-testing';
import { getTemporaryVault } from 'obsidian-integration-testing/vitest-global-setup-plugin';
import {
  beforeAll,
  describe,
  expect,
  it
} from 'vitest';

/**
 * The settings component every plugin exposes for editing its own settings.
 */
interface SettingsEditableComponent {
  readonly editAndSave: (this: void, settingsEditor: (settings: Record<string, unknown>) => void) => Promise<void>;
}

/**
 * The plugin, reduced to the settings surface the film configures.
 */
interface SettingsEditablePlugin {
  readonly pluginSettingsComponent: SettingsEditableComponent;
}

const PLUGIN_ID = 'embed-html';

/**
 * The README film shape: 1200x720 CSS pixels, shown at width 600.
 */
const WIDTH_IN_PIXELS = 1200;
const HEIGHT_IN_PIXELS = 720;

const FILMS_DIRECTORY = join(process.cwd(), 'demo-films');
const FILM_NAME = 'embed-report';

const NOTE_PATH = 'Quarterly report.md';
const HTML_PATH = 'report.html';

/**
 * The inline title is the note's heading, so the text carries none of its own. It ends on an empty line, where
 * the caret waits for the embed.
 */
const NOTE_CONTENT = 'Revenue for the first three quarters, as the finance tool exported it:\n\n';

const EMBED_LINE = '![[report.html]]';

/**
 * Text only the rendered page shows, so a frame is shot after the embed ran rather than while it loads.
 */
const REPORT_HEADING = 'Revenue by region';

const SUGGESTION_SELECTOR = '.suggestion-container .suggestion-item.is-selected';

/**
 * A render settle: a poll can say the state behind a frame has arrived, never that its pixels have.
 */
const SETTLE_DELAY_IN_MILLISECONDS = 900;

const WAIT_TIMEOUT_IN_MILLISECONDS = 60_000;

beforeAll(async () => {
  const vault = getTemporaryVault();

  vault.populate({
    [HTML_PATH]: buildReportHtml(),
    [NOTE_PATH]: NOTE_CONTENT
  });
  await vault.syncToDevice();

  await applyObsidianTheme({ theme: 'dark', vaultPath: vaultPath() });

  await pollInObsidian({
    input: { htmlPath: HTML_PATH },
    poll({ app, htmlPath }): boolean {
      return app.vault.getFileByPath(htmlPath) !== null;
    },
    start({ app }): void {
      // The note and the embed are the subject, so both sidebars give the frame to them.
      app.workspace.leftSplit.collapse();
      app.workspace.rightSplit.collapse();
    },
    timeoutInMilliseconds: WAIT_TIMEOUT_IN_MILLISECONDS,
    timeoutMessage: 'the staged vault never became readable',
    until: (isPresent: boolean): boolean => isPresent,
    vaultPath: vaultPath()
  });

  await evalInObsidian({
    async callback({ app, pluginId }): Promise<void> {
      const plugin: unknown = app.plugins.getPlugin(pluginId);
      if (!plugin) {
        throw new Error('The plugin is not loaded.');
      }

      // A frame that matches the theme, so the page reads as part of the note rather than a pasted rectangle.
      await (plugin as SettingsEditablePlugin).pluginSettingsComponent.editAndSave((settings) => {
        settings['background'] = 'var(--background-primary)';
        settings['border'] = '1px solid var(--background-modifier-border)';
        settings['borderRadius'] = '8px';
      });
    },
    input: { pluginId: PLUGIN_ID },
    vaultPath: vaultPath()
  });
});

describe('desktop demo film', () => {
  it('embed-report - type an embed and watch the page render', async () => {
    await resetNote();

    const film = await startFilm({ filmsFolder: FILMS_DIRECTORY, name: FILM_NAME, theme: 'dark' });

    await film.shot(await shoot(), { caption: 'An HTML report sits in the vault', hold: 1.5 });

    await typeText('![[rep');
    await waitForSuggestion(HTML_PATH);
    await film.shot(await shoot(), { caption: 'Embed it like any other file', hold: 1.3 });

    await pressEnter();
    await waitForEditorValue(EMBED_LINE);
    await pressEnter();
    await waitForRenderedReport();
    await film.shot(await shoot(), { caption: 'The page renders right in the note', hold: 2.5 });

    await resetNote();
    await film.shot(await shoot(), { caption: 'An HTML report sits in the vault', hold: 0.5 });

    const manifest = await film.finish();
    expect(manifest.frames).toHaveLength(4);
  });
});

/**
 * Builds the staged report: the shape a report exported from another tool has, following the app's color
 * scheme.
 *
 * @returns The page's HTML.
 */
function buildReportHtml(): string {
  return `<h2>${REPORT_HEADING}</h2>\n`
    + '<table>\n'
    + '<tr><th>Region</th><th>Q1</th><th>Q2</th><th>Q3</th></tr>\n'
    + '<tr><td>North</td><td>412</td><td>488</td><td>531</td></tr>\n'
    + '<tr><td>South</td><td>288</td><td>301</td><td>352</td></tr>\n'
    + '<tr><td>Europe</td><td>644</td><td>702</td><td>688</td></tr>\n'
    + '</table>\n'
    + '<p>Exported from the finance tool, embedded straight into the note.</p>\n'
    + '<style>\n'
    + '  :root { color-scheme: light dark; }\n'
    + '  body { font-family: ui-sans-serif, system-ui, sans-serif; margin: 0; padding: 14px; line-height: 1.5; }\n'
    + '  h2 { margin: 0 0 10px; font-size: 18px; }\n'
    + '  table { border-collapse: collapse; }\n'
    + '  th, td { border: 1px solid rgba(128, 128, 128, 0.4); padding: 6px 12px; text-align: left; }\n'
    + '</style>\n';
}

async function pressEnter(): Promise<void> {
  await evalInObsidian({
    async callback({ lib: { pressKey } }): Promise<void> {
      await pressKey({ key: 'Enter' });
    },
    vaultPath: vaultPath()
  });
}

/**
 * Opens the staged note in Live Preview, puts its text back, and parks the caret on its last, empty line.
 */
async function resetNote(): Promise<void> {
  await pollInObsidian({
    input: { noteContent: NOTE_CONTENT, notePath: NOTE_PATH },
    poll({ app }): string {
      return app.workspace.activeEditor?.editor?.getValue() ?? '';
    },
    async start({ app, noteContent, notePath }): Promise<void> {
      const note = app.vault.getFileByPath(notePath);
      if (!note) {
        throw new Error('The staged note is missing.');
      }

      const leaf = app.workspace.getLeaf(false);
      await leaf.openFile(note, { active: true, state: { mode: 'source', source: false } });
      const editor = app.workspace.activeEditor?.editor;
      if (!editor) {
        throw new Error('The staged note has no editor.');
      }

      editor.setValue(noteContent);
      const lastLine = editor.lastLine();
      editor.setCursor({ ch: editor.getLine(lastLine).length, line: lastLine });
      editor.focus();
    },
    timeoutInMilliseconds: WAIT_TIMEOUT_IN_MILLISECONDS,
    timeoutMessage: 'the staged note never showed its text',
    until: (value: string): boolean => value === NOTE_CONTENT,
    vaultPath: vaultPath()
  });

  await settle();
}

async function settle(): Promise<void> {
  await evalInObsidian({
    async callback({ settleDelayInMilliseconds }): Promise<void> {
      await sleep(settleDelayInMilliseconds);
    },
    input: { settleDelayInMilliseconds: SETTLE_DELAY_IN_MILLISECONDS },
    vaultPath: vaultPath()
  });
}

async function shoot(): Promise<Uint8Array> {
  const bytes = await captureObsidianScreenshot({
    heightInPixels: HEIGHT_IN_PIXELS,
    vaultPath: vaultPath(),
    widthInPixels: WIDTH_IN_PIXELS
  });

  expect(readPngDimensions(bytes)).toStrictEqual({
    heightInPixels: HEIGHT_IN_PIXELS,
    widthInPixels: WIDTH_IN_PIXELS
  });

  return bytes;
}

/**
 * Presses the text into the editor, one trusted key at a time.
 *
 * @param text - What to type.
 */
async function typeText(text: string): Promise<void> {
  await evalInObsidian({
    async callback({ lib: { pressKey }, text: typed }): Promise<void> {
      // Sequential on purpose: keystrokes are ordered, and pressing them in parallel would race the editor.
      for (const character of typed) {
        await pressKey({ key: character });
      }
    },
    input: { text },
    vaultPath: vaultPath()
  });
}

function vaultPath(): string {
  return getTemporaryVault().path;
}

async function waitForEditorValue(expectedLine: string): Promise<void> {
  await pollInObsidian({
    poll({ app }): string {
      return app.workspace.activeEditor?.editor?.getValue() ?? '';
    },
    timeoutInMilliseconds: WAIT_TIMEOUT_IN_MILLISECONDS,
    timeoutMessage: `the note never held ${expectedLine}`,
    until: (value: string): boolean => value.includes(expectedLine),
    vaultPath: vaultPath()
  });
}

/**
 * Waits until the embed's frame shows the report, after the caret has left its line.
 */
async function waitForRenderedReport(): Promise<void> {
  await pollInObsidian({
    input: { reportHeading: REPORT_HEADING },
    poll({ reportHeading }): boolean {
      const frames = [...document.querySelectorAll<HTMLIFrameElement>('.workspace-leaf.mod-active .markdown-source-view iframe')];
      return frames.some((frame) => frame.contentDocument?.body.textContent.includes(reportHeading) ?? false);
    },
    timeoutInMilliseconds: WAIT_TIMEOUT_IN_MILLISECONDS,
    timeoutMessage: 'the report never rendered in the note',
    until: (isRendered: boolean): boolean => isRendered,
    vaultPath: vaultPath()
  });
  await settle();
}

/**
 * Waits until Obsidian's link suggestion highlights the expected file.
 *
 * @param expectedSuggestion - The text the highlighted suggestion must carry.
 */
async function waitForSuggestion(expectedSuggestion: string): Promise<void> {
  await pollInObsidian({
    input: { suggestionSelector: SUGGESTION_SELECTOR },
    poll({ suggestionSelector }): string {
      return document.querySelector(suggestionSelector)?.textContent ?? '';
    },
    timeoutInMilliseconds: WAIT_TIMEOUT_IN_MILLISECONDS,
    timeoutMessage: `the link suggestion never highlighted ${expectedSuggestion}`,
    until: (text: string): boolean => text.includes(expectedSuggestion.replace(/\.html$/, '')),
    vaultPath: vaultPath()
  });
  await settle();
}
