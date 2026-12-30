import type { App } from 'obsidian';

import { initI18N } from '@mnaoumov/obsidian-lib/i18n/i18n';
import { castTo } from '@mnaoumov/typescript-lib/object-utils';
import {
  beforeAll,
  describe,
  expect,
  it,
  vi
} from 'vitest';

vi.mock('./html-file-view.ts', () => ({
  HtmlFileView: vi.fn()
}));

// eslint-disable-next-line import-x/first -- vi.mock must precede imports.
import { translationsMap } from '../i18n/translations-map.ts';
// eslint-disable-next-line import-x/first -- vi.mock must precede imports.
import { FindInHtmlFileCommandHandler } from './find-in-html-file-command-handler.ts';
// eslint-disable-next-line import-x/first -- vi.mock must precede imports.
import { HtmlFileView } from './html-file-view.ts';

interface ViewStub {
  readonly openFind: ReturnType<typeof vi.fn>;
}

beforeAll(async () => {
  await initI18N(translationsMap);
});

describe('FindInHtmlFileCommandHandler', () => {
  it('should build the Find in HTML file command', () => {
    const command = createHandler(null).buildCommand();

    expect(command.id).toBe('find-in-html-file');
    expect(command.name).toBe('Find in HTML file');
    expect(command.icon).toBe('search');
    expect(command.hotkeys).toBeUndefined();
  });

  it('should be unavailable without an active HTML file view', () => {
    const command = createHandler(null).buildCommand();

    expect(command.checkCallback?.(true)).toBe(false);
  });

  it('should open the find bar of the active HTML file view', () => {
    const view: ViewStub = { openFind: vi.fn() };
    const getActiveViewOfType = vi.fn().mockReturnValue(view);
    const command = createHandler(view, getActiveViewOfType).buildCommand();

    expect(command.checkCallback?.(true)).toBe(true);
    expect(view.openFind).not.toHaveBeenCalled();

    command.checkCallback?.(false);

    expect(view.openFind).toHaveBeenCalledOnce();
    expect(getActiveViewOfType).toHaveBeenCalledWith(HtmlFileView);
  });
});

function createHandler(view: null | ViewStub, getActiveViewOfType = vi.fn().mockReturnValue(view)): FindInHtmlFileCommandHandler {
  const app = castTo<App>({ workspace: { getActiveViewOfType } });
  return new FindInHtmlFileCommandHandler({ app });
}
