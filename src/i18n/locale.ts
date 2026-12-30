/**
 * @file
 *
 * The type every locale but English has, derived from the English strings.
 */

import type { DefaultTranslationsBase } from '@mnaoumov/obsidian-lib/i18n/default-translations';

import type { en } from './locales/en.ts';

/**
 * The strings of one language: all of the plugin's own, so a missing one fails the type check, and any of the ones
 * `@mnaoumov/obsidian-lib` shows. Those are optional, because the library adds strings of its own between releases,
 * and one with no translation falls back to English.
 */
export type Locale = Partial<OptionalStrings<DefaultTranslationsBase>> & RequiredStrings<typeof en>;

/**
 * The strings of `@mnaoumov/obsidian-lib` in one language.
 */
export type ObsidianLibLocale = OptionalStrings<DefaultTranslationsBase>['obsidianLib'];

type OptionalStrings<T> = {
  readonly [Key in keyof T]: T[Key] extends string ? string : Partial<OptionalStrings<T[Key]>>;
};

type RequiredStrings<T> = {
  readonly [Key in keyof T]: T[Key] extends string ? string : RequiredStrings<T[Key]>;
};
