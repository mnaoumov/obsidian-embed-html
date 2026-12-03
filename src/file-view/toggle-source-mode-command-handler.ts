import type { App } from 'obsidian';

import { GlobalCommandHandler } from '@mnaoumov/obsidian-lib/command-handlers/global-command-handler';

import { HtmlFileView } from './html-file-view.ts';

interface ToggleSourceModeCommandHandlerConstructorParams {
  readonly app: App;
}

/**
 * The `Toggle source view` command: switches the active HTML file view between the rendered page and its source.
 */
export class ToggleSourceModeCommandHandler extends GlobalCommandHandler {
  private readonly app: App;

  public constructor(params: ToggleSourceModeCommandHandlerConstructorParams) {
    super({
      icon: 'code',
      id: 'toggle-source-view',
      name: 'Toggle source view'
    });
    this.app = params.app;
  }

  protected override canExecute(): boolean {
    return this.app.workspace.getActiveViewOfType(HtmlFileView) !== null;
  }

  protected override async execute(): Promise<void> {
    await this.app.workspace.getActiveViewOfType(HtmlFileView)?.toggleSourceModeAsync();
  }
}
