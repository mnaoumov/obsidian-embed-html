import {
  initI18N,
  t
} from '@mnaoumov/obsidian-lib/i18n/i18n';
import { en as obsidianLibEn } from '@mnaoumov/obsidian-lib/i18n/locales/en';
import { getLanguage as getLanguageOriginal } from 'obsidian';
import {
  afterEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { en } from './locales/en.ts';
import { zh } from './locales/zh.ts';
import { translationsMap } from './translations-map.ts';

vi.mock('obsidian', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getLanguage: vi.fn(() => 'en')
}));

const getLanguage = vi.mocked(getLanguageOriginal);

afterEach(() => {
  getLanguage.mockReturnValue('en');
});

describe('translationsMap', () => {
  it('should load the Chinese strings through their loader', async () => {
    expect(await translationsMap.zh()).toBe(zh);
  });

  it.each([
    ['en', 'Show source', 'Manage settings'],
    ['zh', '显示源代码', '管理设置'],
    ['zh-TW', '显示源代码', '管理设置'],
    ['de', 'Show source', 'Manage settings']
  ])('should show the plugin\'s and the library\'s strings when Obsidian is set to %s', async (language, showSource, manageSettings) => {
    getLanguage.mockReturnValue(language);

    await initI18N(translationsMap);

    expect(t(($) => $.htmlFileView.showSource)).toBe(showSource);
    expect(t(($) => $.obsidianLib.settingsManagement.name)).toBe(manageSettings);
  });
});

describe('zh', () => {
  const defaultStrings = flatten({ ...en, ...obsidianLibEn });
  // Taken before any test runs, because `initI18N` merges the library's strings into `en` in place.
  const pluginKeys = [...flatten(en).keys()].sort();
  const strings = flatten(zh);

  it('should translate every string of the plugin', () => {
    expect([...strings.keys()].filter((key) => !key.startsWith('obsidianLib.')).sort()).toStrictEqual(pluginKeys);
  });

  it('should hold no string that the plugin and the library do not have', () => {
    expect([...strings.keys()].filter((key) => !defaultStrings.has(key))).toStrictEqual([]);
  });

  it('should keep the placeholders of every string', () => {
    const changedKeys = [...strings].filter(([key, text]) => getPlaceholders(text) !== getPlaceholders(defaultStrings.get(key) ?? '')).map(([key]) => key);
    expect(changedKeys).toStrictEqual([]);
  });
});

function flatten(value: object, prefix = ''): Map<string, string> {
  const strings = new Map<string, string>();
  for (const [key, child] of Object.entries(value) as [string, object | string][]) {
    if (typeof child === 'string') {
      strings.set(prefix + key, child);
      continue;
    }
    for (const [childKey, text] of flatten(child, `${prefix}${key}.`)) {
      strings.set(childKey, text);
    }
  }
  return strings;
}

function getPlaceholders(text: string): string {
  return [...new Set(text.match(/\{\{[^}]+\}\}/g))].sort().join(' ');
}
