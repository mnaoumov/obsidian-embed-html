import { evalInObsidian } from 'obsidian-integration-testing';
import { getTemporaryVault } from 'obsidian-integration-testing/vitest-global-setup-plugin';
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it
} from 'vitest';

interface InterfaceTexts {
  readonly commandNames: readonly (string | undefined)[];
  readonly settingsText: string;
}

/**
 * Sets Obsidian's language and reloads the plugin, which reads the language when it loads. The harness owns the
 * Obsidian it drives, so the language of the user's own Obsidian is not touched.
 *
 * @param language - The language code, or `null` for none, which makes Obsidian follow the system's language.
 * @returns The texts the plugin shows.
 */
async function readTextsInLanguage(language: null | string): Promise<InterfaceTexts> {
  return evalInObsidian({
    callback: async ({ app, language: newLanguage }) => {
      const LANGUAGE_KEY = 'language';
      const PLUGIN_ID = 'embed-html';

      if (newLanguage === null) {
        window.localStorage.removeItem(LANGUAGE_KEY);
      } else {
        window.localStorage.setItem(LANGUAGE_KEY, newLanguage);
      }
      await app.plugins.disablePlugin(PLUGIN_ID);
      await app.plugins.enablePlugin(PLUGIN_ID);

      app.setting.open();
      app.setting.openTabById(PLUGIN_ID);
      const settingsText = app.setting.activeTab?.containerEl.textContent ?? '';
      app.setting.close();

      return {
        commandNames: ['find-in-html-file', 'toggle-source-view'].map((id) => app.commands.commands[`${PLUGIN_ID}:${id}`]?.name),
        settingsText
      };
    },
    input: { language },
    vaultPath: getTemporaryVault().path
  });
}

describe('interface language', () => {
  let originalLanguage: null | string = null;

  beforeAll(async () => {
    originalLanguage = await evalInObsidian({
      callback: () => window.localStorage.getItem('language'),
      vaultPath: getTemporaryVault().path
    });
  });

  afterAll(async () => {
    await readTextsInLanguage(originalLanguage);
  });

  it('should show the commands and the settings in Chinese when Obsidian is set to Chinese', async () => {
    const texts = await readTextsInLanguage('zh');

    expect(texts.commandNames).toEqual([expect.stringContaining('在 HTML 文件中查找'), expect.stringContaining('切换源代码视图')]);
    // The plugin's own settings, a sentence with code spans in it, and a setting of the library.
    expect(texts.settingsText).toContain('默认宽度');
    expect(texts.settingsText).toContain('内容关键字（max-content、min-content、fit-content）');
    expect(texts.settingsText).toContain('何时显示更新日志');
    expect(texts.settingsText).not.toContain('Default width');
  });

  it('should show English when Obsidian is set to a language the plugin has no strings for', async () => {
    const texts = await readTextsInLanguage('de');

    expect(texts.commandNames).toEqual([expect.stringContaining('Find in HTML file'), expect.stringContaining('Toggle source view')]);
    expect(texts.settingsText).toContain('Default width');
  });
});
