import type { App as AppOriginal } from 'obsidian';

import { noopAsync } from '@mnaoumov/typescript-lib/function';
import { strictProxy } from '@mnaoumov/typescript-test-toolkit/strict-proxy';
import { App } from 'obsidian-test-mocks/obsidian';
import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { HtmlFileView } from './html-file-view.ts';
import { ToggleSourceModeCommandHandler } from './toggle-source-mode-command-handler.ts';

let app: AppOriginal;

describe('ToggleSourceModeCommandHandler', () => {
  it('should build the toggle source view command', () => {
    const command = new ToggleSourceModeCommandHandler({ app }).buildCommand();

    expect(command.id).toBe('toggle-source-view');
    expect(command.name).toBe('Toggle source view');
    expect(command.icon).toBe('code');
  });

  it('should be unavailable when no HTML file view is active', () => {
    vi.spyOn(app.workspace, 'getActiveViewOfType').mockReturnValue(null);
    const command = new ToggleSourceModeCommandHandler({ app }).buildCommand();

    expect(command.checkCallback?.(true)).toBe(false);
  });

  it('should toggle the active HTML file view', async () => {
    const toggleSourceModeAsync = vi.fn(noopAsync);
    const view = strictProxy<HtmlFileView>({ toggleSourceModeAsync });
    const getActiveViewOfType = vi.spyOn(app.workspace, 'getActiveViewOfType').mockReturnValue(view);
    const command = new ToggleSourceModeCommandHandler({ app }).buildCommand();

    expect(command.checkCallback?.(true)).toBe(true);
    expect(toggleSourceModeAsync).not.toHaveBeenCalled();
    command.checkCallback?.(false);

    await vi.waitFor(() => {
      expect(toggleSourceModeAsync).toHaveBeenCalledOnce();
    });
    expect(getActiveViewOfType).toHaveBeenCalledWith(HtmlFileView);
  });
});

beforeEach(() => {
  vi.restoreAllMocks();
  app = App.createConfigured__().asOriginalType__();
});
