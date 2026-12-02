import type { MarkdownViewEphemeralState } from '@obsidian-typings/obsidian-public-latest';

import {
  FileView,
  Platform,
  Scope,
  TFile,
  WorkspaceLeaf
} from 'obsidian';

import type { PluginSettingsComponent } from '../settings/plugin-settings-component.ts';

import { HtmlEmbedComponent } from '../embed/html-embed-component.ts';
import { FindBarComponent } from './find-bar-component.ts';

const FIND_KEY = 'f';

export class HtmlFileView extends FileView {
  public static readonly VIEW_TYPE = 'html-file-view';
  /**
   * The view's find bar.
   */
  public readonly findBarComponent: FindBarComponent;

  private htmlEmbedComponent?: HtmlEmbedComponent;
  private removeFrameKeyListener: (() => void) | null = null;

  public constructor(leaf: WorkspaceLeaf, private readonly pluginSettingsComponent: PluginSettingsComponent) {
    super(leaf);

    this.findBarComponent = new FindBarComponent({
      findTarget: {
        getDocument: (): Document | null => this.htmlEmbedComponent?.getFrameDocument() ?? null,
        isIsolated: (): boolean => this.htmlEmbedComponent?.isFrameIsolated() ?? false
      },
      parentEl: this.containerEl,
      placeBeforeEl: this.contentEl
    });
    this.addChild(this.findBarComponent);

    // The view scope takes `Mod+F` while the view is focused, ahead of Obsidian's own editor search, which does not
    // reach into the frame.
    this.scope = new Scope(this.app.scope);
    this.scope.register(['Mod'], FIND_KEY, () => {
      this.openFind();
      return false;
    });

    this.register(() => {
      this.removeFrameKeyListener?.();
      this.removeFrameKeyListener = null;
    });
  }

  public override getViewType(): string {
    return HtmlFileView.VIEW_TYPE;
  }

  public override onload(): void {
    super.onload();
    // A button as well as the key, because a phone has no `Mod+F`.
    this.addAction('search', 'Find in page', () => {
      this.openFind();
    });
  }

  public override async onLoadFile(file: TFile): Promise<void> {
    await super.onLoadFile(file);
    // The view is reused when another HTML file opens in its tab. The previous file's embed must go, or a change to
    // that file would render it over the new page.
    if (this.htmlEmbedComponent) {
      this.removeChild(this.htmlEmbedComponent);
    }
    this.htmlEmbedComponent = new HtmlEmbedComponent({
      app: this.app,
      containerEl: this.contentEl,
      file,
      onFrameLoad: (doc): void => {
        this.handleFrameLoad(doc);
      },
      pluginSettingsComponent: this.pluginSettingsComponent,
      subpath: ''
    });
    this.addChild(this.htmlEmbedComponent);
    await this.htmlEmbedComponent.loadFileAsync();
  }

  /**
   * Opens the find bar, searching for the text selected in the page when there is any.
   */
  public openFind(): void {
    const selectedText = this.htmlEmbedComponent?.getFrameDocument()?.getSelection()?.toString() ?? '';
    this.findBarComponent.open(selectedText.includes('\n') ? '' : selectedText);
  }

  public override setEphemeralState(state: unknown): void {
    super.setEphemeralState(state);
    const ephemeralState = state as Pick<MarkdownViewEphemeralState, 'subpath'>;
    this.htmlEmbedComponent?.setSubpath(ephemeralState.subpath ?? '');
  }

  private handleFrameKeyDown($event: KeyboardEvent): void {
    const isModifierPressed = Platform.isMacOS ? $event.metaKey : $event.ctrlKey;
    if (isModifierPressed && !$event.altKey && !$event.shiftKey && $event.key.toLowerCase() === FIND_KEY) {
      $event.preventDefault();
      this.openFind();
      return;
    }
    if (!($event.key === 'Escape' && this.findBarComponent.isOpen())) {
      return;
    }

    $event.preventDefault();
    this.findBarComponent.close();
  }

  private handleFrameLoad(doc: Document): void {
    // Once the page is clicked, the keyboard goes to the frame's document, which Obsidian's key handling never sees.
    // A reload brings a new document, so the listener moves with it.
    this.removeFrameKeyListener?.();
    const listener = ($event: KeyboardEvent): void => {
      this.handleFrameKeyDown($event);
    };
    doc.addEventListener('keydown', listener);
    this.removeFrameKeyListener = (): void => {
      doc.removeEventListener('keydown', listener);
    };

    // A live reload replaced the document the matches pointed into.
    this.findBarComponent.rerun();
  }
}
