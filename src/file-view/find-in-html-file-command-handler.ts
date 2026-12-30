import type { App } from 'obsidian';

import { GlobalCommandHandler } from '@mnaoumov/obsidian-lib/command-handlers/global-command-handler';
import { t } from '@mnaoumov/obsidian-lib/i18n/i18n';

import { HtmlFileView } from './html-file-view.ts';

interface FindInHtmlFileCommandHandlerConstructorParams {
  readonly app: App;
}

/**
 * The `Find in HTML file` command, which opens the find bar of the active HTML file view.
 *
 * It has no default hotkey: `Mod+F` already reaches the view through its own scope, and a default here would clash
 * with Obsidian's editor search. The command is what a phone, or a different hotkey, uses.
 */
export class FindInHtmlFileCommandHandler extends GlobalCommandHandler {
  private readonly app: App;

  public constructor(params: FindInHtmlFileCommandHandlerConstructorParams) {
    super({
      icon: 'search',
      id: 'find-in-html-file',
      name: t(($) => $.commands.findInHtmlFile)
    });
    this.app = params.app;
  }

  protected override canExecute(): boolean {
    return this.getActiveView() !== null;
  }

  protected override execute(): void {
    this.getActiveView()?.openFind();
  }

  private getActiveView(): HtmlFileView | null {
    return this.app.workspace.getActiveViewOfType(HtmlFileView);
  }
}
