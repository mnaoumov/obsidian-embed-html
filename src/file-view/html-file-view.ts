import type { MarkdownViewEphemeralState } from '@obsidian-typings/obsidian-public-latest';
import type {
  TAbstractFile,
  TFile,
  ViewStateResult,
  WorkspaceLeaf
} from 'obsidian';

import { invokeAsyncSafely } from '@mnaoumov/typescript-lib/async';
import {
  FileView,
  Platform,
  Scope,
  setIcon
} from 'obsidian';

import type { FindSession } from '../embed/find-in-document.ts';
import type { IsolatedFrameKey } from '../embed/isolated-frame.ts';
import type { PluginSettingsComponent } from '../settings/plugin-settings-component.ts';

import { decodeHtmlBytes } from '../embed/html-decoding.ts';
import { HtmlEmbedComponent } from '../embed/html-embed-component.ts';
import { FindBarComponent } from './find-bar-component.ts';
import {
  HTML_SOURCE_CLASS,
  renderHtmlSource
} from './html-source-renderer.ts';

/**
 * The class the file view's content element carries while it shows the source.
 */
export const SOURCE_MODE_CLASS = 'embed-html-source-mode';

const FIND_KEY = 'f';
const FIND_UNAVAILABLE_IN_SOURCE_MODE_TEXT = 'Not available in source view';
const SHOW_SOURCE_LABEL = 'Show source';
const SHOW_RENDERED_PAGE_LABEL = 'Show rendered page';

/**
 * The CSS properties `HtmlEmbedComponent` writes on its container to size and decorate the page. The source mode
 * clears them, because they size the pane for a frame it no longer shows.
 */
const EMBED_CONTAINER_CSS_PROPS = {
  'background': '',
  'border': '',
  'border-radius': '',
  'height': '',
  'max-height': '',
  'max-width': '',
  'min-height': '',
  'min-width': '',
  'overflow': '',
  'width': ''
} as const;

interface HtmlFileViewState extends Record<string, unknown> {
  readonly isSourceMode?: unknown;
}

export class HtmlFileView extends FileView {
  public static readonly VIEW_TYPE = 'html-file-view';
  /**
   * The view's find bar.
   */
  public readonly findBarComponent: FindBarComponent;

  /**
   * Whether the view shows the file's source rather than the rendered page.
   *
   * @returns Whether the source is shown.
   */
  public get isSourceMode(): boolean {
    return this._isSourceMode;
  }

  private _isSourceMode = false;
  private htmlEmbedComponent?: HtmlEmbedComponent | undefined;
  private removeFrameKeyListener: (() => void) | null = null;
  private renderGeneration = 0;
  private sourceFile: null | TFile = null;
  private readonly sourceModeActionEl: HTMLElement;
  private subpath = '';

  public constructor(leaf: WorkspaceLeaf, private readonly pluginSettingsComponent: PluginSettingsComponent) {
    super(leaf);

    this.findBarComponent = new FindBarComponent({
      findTarget: {
        find: (request): FindSession | null => this.htmlEmbedComponent?.find(request) ?? null,
        getUnavailableText: (): null | string => this._isSourceMode ? FIND_UNAVAILABLE_IN_SOURCE_MODE_TEXT : null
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

    this.sourceModeActionEl = this.addAction('code', SHOW_SOURCE_LABEL, () => {
      invokeAsyncSafely(async () => this.toggleSourceModeAsync());
    });
  }

  public override getState(): Record<string, unknown> {
    return {
      ...super.getState(),
      isSourceMode: this._isSourceMode
    };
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
    // The embed re-renders the rendered page itself when the file changes; the source is the view's own.
    this.registerEvent(this.app.vault.on('modify', (file) => {
      this.handleFileModified(file);
    }));
  }

  public override async onLoadFile(file: TFile): Promise<void> {
    await super.onLoadFile(file);
    // The target belonged to the previous file; the new one's arrives with the ephemeral state.
    this.subpath = '';
    await this.renderAsync(file);
  }

  /**
   * Opens the find bar, searching for the text selected in the page when there is any.
   *
   * @param selectedText - The selected text. Read from the page by default, which an isolated page does not allow.
   */
  public openFind(selectedText = this.htmlEmbedComponent?.getFrameDocument()?.getSelection()?.toString() ?? ''): void {
    this.findBarComponent.open(selectedText.includes('\n') ? '' : selectedText);
  }

  public override setEphemeralState(state: unknown): void {
    super.setEphemeralState(state);
    const ephemeralState = state as Pick<MarkdownViewEphemeralState, 'subpath'>;
    const subpath = ephemeralState.subpath ?? '';
    // Opening a file applies a state right after the page is rendered. With no target before or after, rendering again
    // would only replace the frame under the reader, losing the selection and a search just started.
    if (subpath === '' && this.subpath === '') {
      return;
    }
    this.subpath = subpath;
    this.htmlEmbedComponent?.setSubpath(this.subpath);
  }

  public override async setState(state: unknown, result: ViewStateResult): Promise<void> {
    const isSourceMode = (state as HtmlFileViewState | null)?.isSourceMode === true;
    const previousFile = this.file;
    const hasModeChanged = isSourceMode !== this._isSourceMode;
    this._isSourceMode = isSourceMode;
    await super.setState(state, result);
    // A state naming the file already shown does not reload it, so the new mode is rendered here.
    if (hasModeChanged && this.file && this.file === previousFile) {
      await this.renderAsync(this.file);
    }
  }

  /**
   * Switches between the rendered page and its source. The file is never written.
   */
  public async toggleSourceModeAsync(): Promise<void> {
    this._isSourceMode = !this._isSourceMode;
    this.app.workspace.requestSaveLayout();
    if (this.file) {
      await this.renderAsync(this.file);
    } else {
      this.updateSourceModeAction();
    }
  }

  private handleFileModified(file: TAbstractFile): void {
    if (!this._isSourceMode || !this.file || file !== this.file) {
      return;
    }
    const currentFile = this.file;
    invokeAsyncSafely(async () => this.renderAsync(currentFile));
  }

  private handleFrameKey(key: IsolatedFrameKey): void {
    if (key.key === 'find') {
      this.openFind(key.selectedText);
    } else {
      this.findBarComponent.close();
    }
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

  private handleFrameLoad(doc: Document | null): void {
    // Once the page is clicked, the keyboard goes to the frame's document, which Obsidian's key handling never sees.
    // A reload brings a new document, so the listener moves with it.
    this.removeFrameKeyListener?.();
    this.removeFrameKeyListener = null;
    // An isolated frame has no document here, and reports the keys itself.
    if (doc) {
      const listener = ($event: KeyboardEvent): void => {
        this.handleFrameKeyDown($event);
      };
      doc.addEventListener('keydown', listener);
      this.removeFrameKeyListener = (): void => {
        doc.removeEventListener('keydown', listener);
      };
    }

    // A live reload replaced the document the matches pointed into.
    this.findBarComponent.rerun();
  }

  private removeHtmlEmbedComponent(): void {
    if (!this.htmlEmbedComponent) {
      return;
    }
    this.removeChild(this.htmlEmbedComponent);
    this.htmlEmbedComponent = undefined;
  }

  private async renderAsync(file: TFile): Promise<void> {
    this.renderGeneration++;
    const renderGeneration = this.renderGeneration;
    this.updateSourceModeAction();
    this.contentEl.toggleClass(SOURCE_MODE_CLASS, this._isSourceMode);

    if (!this._isSourceMode) {
      // The view is reused when another HTML file opens in its tab. The previous file's embed must go, or a change to
      // that file would render it over the new page.
      this.removeHtmlEmbedComponent();
      this.htmlEmbedComponent = new HtmlEmbedComponent({
        app: this.app,
        containerEl: this.contentEl,
        file,
        onFrameKey: (key): void => {
          this.handleFrameKey(key);
        },
        onFrameLoad: (doc): void => {
          this.handleFrameLoad(doc);
        },
        pluginSettingsComponent: this.pluginSettingsComponent,
        subpath: this.subpath
      });
      this.addChild(this.htmlEmbedComponent);
      await this.htmlEmbedComponent.loadFileAsync();
      // A frame that is slow to load would leave the bar saying what it said about the source.
      this.findBarComponent.rerun();
      return;
    }

    // Bytes, not `vault.read`, so a page saved in a legacy encoding shows its letters, as in the rendered page.
    const source = decodeHtmlBytes(await this.app.vault.readBinary(file));
    if (renderGeneration !== this.renderGeneration) {
      return;
    }

    this.removeHtmlEmbedComponent();
    // A re-render after a change keeps the reader where they were.
    const previousSourceEl = this.sourceFile === file ? this.contentEl.querySelector(`.${HTML_SOURCE_CLASS}`) : null;
    const scrollTop = previousSourceEl?.scrollTop ?? 0;
    this.sourceFile = file;
    this.contentEl.empty();
    this.contentEl.setCssProps(EMBED_CONTAINER_CSS_PROPS);
    const sourceEl = renderHtmlSource(this.contentEl, source);
    sourceEl.scrollTop = scrollTop;
    // The page the matches pointed into is gone.
    this.findBarComponent.rerun();
  }

  private updateSourceModeAction(): void {
    const label = this._isSourceMode ? SHOW_RENDERED_PAGE_LABEL : SHOW_SOURCE_LABEL;
    setIcon(this.sourceModeActionEl, this._isSourceMode ? 'book-open' : 'code');
    this.sourceModeActionEl.setAttribute('aria-label', label);
  }
}
