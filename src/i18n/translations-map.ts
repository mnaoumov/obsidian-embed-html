/**
 * @file
 *
 * The languages the plugin's interface is translated to.
 */

import type { TranslationsMap } from '@mnaoumov/obsidian-lib/i18n/i18n';

import { en } from './locales/en.ts';

/**
 * Each language by its Obsidian code. English is a plain object, because every other language falls back to it. The
 * others are loaders, so only the language Obsidian is set to is built at startup.
 */
export const translationsMap = {
  en,
  zh: async () => {
    const { zh } = await import('./locales/zh.ts');
    return zh;
  }
} as const satisfies TranslationsMap;
