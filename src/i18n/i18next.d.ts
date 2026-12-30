import type { CustomTypeOptionsBase } from '@mnaoumov/obsidian-lib/i18n/custom-type-options';
import type { DefaultTranslationsBase } from '@mnaoumov/obsidian-lib/i18n/default-translations';

import type { en } from './locales/en.ts';

declare module 'i18next' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type -- Need to extend CustomTypeOptionsBase.
  interface CustomTypeOptions extends CustomTypeOptionsBase<DefaultTranslationsBase & typeof en> {
  }
}
