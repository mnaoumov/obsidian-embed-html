import type { EmbedComponent } from '@obsidian-typings/obsidian-public-latest';

import { ComponentEx } from '@mnaoumov/obsidian-lib/components/component-ex';
import { invokeAsyncSafely } from '@mnaoumov/typescript-lib/async';
import { trimStart } from '@mnaoumov/typescript-lib/string';
import {
  App,
  debounce,
  FileSystemAdapter,
  Platform,
  TAbstractFile,
  TFile
} from 'obsidian';

import type { PluginSettingsComponent } from '../settings/plugin-settings-component.ts';
import type { ContentKeyword } from '../sizing/size-spec.ts';
import type {
  FindRequest,
  FindSession
} from './find-in-document.ts';
import type {
  IsolatedFrameKey,
  IsolatedFrameSize
} from './isolated-frame.ts';

import {
  resolveEmbedDecoration,
  resolveEmbedSize
} from '../sizing/embed-size.ts';
import { getContentKeyword } from '../sizing/size-spec.ts';
import { inlineDocumentStylesheetsAsync } from '../stylesheets/document-stylesheet-inliner.ts';
import { readIsolatedStylesheetTextAsync } from '../stylesheets/isolated-stylesheet-reader.ts';
import { readStylesheetTextAsync } from '../stylesheets/stylesheet-reader.ts';
import { buildFileUrl } from './file-url.ts';
import {
  buildFindPattern,
  ensureFindHighlightStyle,
  findInDocument
} from './find-in-document.ts';
import { decodeHtmlBytes } from './html-decoding.ts';
import {
  buildConfigMessage,
  buildFindMessage,
  buildIsolatedFrameScript,
  ISOLATED_SANDBOX_TOKENS,
  parseFindResultMessage,
  parseKeyMessage,
  parseSizeMessage
} from './isolated-frame.ts';
import { inlineIsolatedResourcesAsync } from './isolated-resources.ts';
import {
  addOpenInExternalBrowserButton,
  FRAME_HOST_CLASS
} from './open-in-external-browser-button.ts';
import { measureStickyOverlap } from './sticky-overlap.ts';
import { VaultResourceResolver } from './vault-resource-resolver.ts';

const WIDTH_ATTRIBUTE = 'width';
const HEIGHT_ATTRIBUTE = 'height';
const ALT_ATTRIBUTE = 'alt';

const CONTENT_WIDTH_STYLE_ID = 'embed-html-content-width';
// During content-height measurement the iframe is collapsed to `0px` (so its own viewport height cannot floor the reading) while the container is expanded (a `0`-area ancestor makes the iframe report a `0` content height). Both are restored synchronously, so the ResizeObserver only ever sees the final committed sizes.
const MEASURING_IFRAME_HEIGHT = '0px';
const MEASURING_CONTAINER_HEIGHT = '100000px';

const STYLE_TAG_NAME = 'style';

const HREF_ATTRIBUTE = 'href';
const REL_ATTRIBUTE = 'rel';
const LINK_NODE_NAME = 'LINK';

const RELOAD_AFTER_CHANGE_DEBOUNCE_IN_MILLISECONDS = 300;

interface HtmlEmbedComponentConstructorParams {
  readonly app: App;
  readonly containerEl: HTMLElement;
  readonly file: TFile;
  /**
   * Called when a key the parent acts on is pressed inside an isolated frame, whose keyboard the parent never sees.
   */
  readonly onFrameKey?: (key: IsolatedFrameKey) => void;
  /**
   * Called each time a new frame has loaded, after the embed has set it up. The document is `null` for an isolated
   * frame, whose document the parent cannot reach.
   */
  readonly onFrameLoad?: (doc: Document | null) => void;
  readonly pluginSettingsComponent: PluginSettingsComponent;
  readonly subpath: string;
}

type Mode = 'extract' | 'scroll';

interface Options {
  readonly id: string;
  readonly mode: Mode;
}

interface ScrollPosition {
  readonly left: number;
  readonly top: number;
}

export class HtmlEmbedComponent extends ComponentEx implements EmbedComponent {
  private readonly app: App;
  private buttonEl: HTMLButtonElement | null = null;
  private readonly containerEl: HTMLElement;
  private contentWidthStyleEl: HTMLStyleElement | null = null;
  private readonly file: TFile;
  private findRequest: FindRequest | null = null;
  private findSearchId = 0;
  private heightContentKeyword: ContentKeyword | null = null;
  private iframeEl: HTMLIFrameElement | null = null;
  private isIsolated = false;
  private lastAppliedHeight: null | string = null;
  private lastAppliedWidth: null | string = null;
  private readonly messageWindows = new WeakSet<Window>();
  private readonly onFrameKey: ((key: IsolatedFrameKey) => void) | undefined;
  private readonly onFrameLoad: ((doc: Document | null) => void) | undefined;
  private readonly pluginSettingsComponent: PluginSettingsComponent;
  // Several `modify` events arrive for one save (a tool writing in chunks, an editor saving twice), and each
  // re-render reads and re-parses the whole file; only the last one of a burst is worth rendering.
  private readonly reloadAfterChangeDebounced = debounce(
    () => {
      this.reloadAfterChange();
    },
    RELOAD_AFTER_CHANGE_DEBOUNCE_IN_MILLISECONDS,
    true
  );

  private renderGeneration = 0;
  private resizeObserver: null | ResizeObserver = null;
  private scrollPositionToRestore: null | ScrollPosition = null;
  private stylesheetObserver: MutationObserver | null = null;
  private stylesheetUrls = new Set<string>();
  private subpath: string;
  private widthContentKeyword: ContentKeyword | null = null;

  public constructor(params: HtmlEmbedComponentConstructorParams) {
    super();

    this.app = params.app;
    this.containerEl = params.containerEl;
    this.file = params.file;
    this.subpath = params.subpath;
    this.pluginSettingsComponent = params.pluginSettingsComponent;
    this.onFrameKey = params.onFrameKey;
    this.onFrameLoad = params.onFrameLoad;

    const mo = new MutationObserver(() => {
      this.applySize();
    });
    mo.observe(this.containerEl, {
      attributeFilter: [WIDTH_ATTRIBUTE, HEIGHT_ATTRIBUTE, ALT_ATTRIBUTE],
      attributes: true
    });

    this.register(() => {
      mo.disconnect();
      this.disconnectResizeObserver();
      this.disconnectStylesheetObserver();
      // A render still reading its file must not reach the container, which the next file's embed may already own.
      this.renderGeneration++;
    });
  }

  /**
   * Searches the current frame's page.
   *
   * @param request - What to search for, and where to report it.
   * @returns The search, or `null` before the first frame loads.
   */
  public find(request: FindRequest): FindSession | null {
    if (!this.isIsolated) {
      const doc = this.getFrameDocument();
      return doc ? findInDocument(doc, request) : null;
    }

    // The frame script searches its own document and answers with a message. The id tells its answer from a late one to
    // an earlier search.
    this.findSearchId++;
    const searchId = this.findSearchId;
    this.findRequest = request;
    this.postToFrame(buildFindMessage(searchId, {
      pattern: buildFindPattern(request.query),
      preferredIndex: request.preferredIndex,
      type: 'find'
    }));
    return {
      clear: (): void => {
        this.findRequest = null;
        this.postToFrame(buildFindMessage(searchId, { type: 'clear' }));
      },
      navigate: (direction): void => {
        this.postToFrame(buildFindMessage(searchId, { direction, type: 'navigate' }));
      }
    };
  }

  /**
   * Returns the live document of the current frame.
   *
   * @returns The document, or `null` before the first frame loads and while the frame is isolated.
   */
  public getFrameDocument(): Document | null {
    return this.isIsolated ? null : this.iframeEl?.contentDocument ?? null;
  }

  public loadFile(): void {
    invokeAsyncSafely(async () => this.loadFileAsync());
  }

  public async loadFileAsync(): Promise<void> {
    // A newer render (a file change, a subpath switch) may start while this one still awaits the file.
    // Only the newest may touch the container, so a slow older read never replaces fresher content.
    this.renderGeneration++;
    const renderGeneration = this.renderGeneration;

    // Bytes, not `vault.read`: that always decodes as UTF-8, so a page saved in a legacy encoding (a
    // Windows-1251 `<meta charset>`) lost every non-ASCII letter to U+FFFD before it reached `srcdoc`.
    const html = decodeHtmlBytes(await this.app.vault.readBinary(this.file));
    const parsedDoc = new DOMParser().parseFromString(html, 'text/html');
    // The injected `<base>` must be the FIRST thing in `<head>`: a `<base>` only governs the elements
    // that follow it, so appending it left every preceding relative `<link rel="stylesheet">` / `<img>` /
    // `<script>` to resolve against the srcdoc's inherited base (`app://obsidian.md/`) and 404.
    const base = parsedDoc.querySelector('base') ?? parsedDoc.head.createEl('base', { prepend: true });
    const resourceUrl = this.app.vault.getResourcePath(this.file);
    base.href = resourceUrl;
    parsedDoc.head.createEl('script', {
      attr: {
        src: `${location.origin}/enhance.js`
      }
    });

    // Read once per render, so a settings switch reaches the embeds rendered after it and never turns a
    // live frame half-isolated.
    const isIsolated = this.pluginSettingsComponent.settings.shouldIsolateHtmlFiles;

    // Stylesheets cannot stay external — Obsidian's CSP follows the embed into the iframe and blocks them.
    // The URLs read are recorded so a change to one of those files re-renders the embed too.
    const stylesheetUrls = new Set<string>();
    await this.inlineStylesheetsAsync(parsedDoc, resourceUrl, stylesheetUrls, isIsolated);

    if (isIsolated) {
      await inlineIsolatedResourcesAsync({
        app: this.app,
        doc: parsedDoc,
        file: this.file
      });
    }

    if (renderGeneration !== this.renderGeneration) {
      return;
    }
    this.stylesheetUrls = stylesheetUrls;

    this.isIsolated = isIsolated;
    if (isIsolated) {
      this.prepareIsolatedDocument(parsedDoc);
    }

    const iframeHtml = parsedDoc.documentElement.outerHTML;

    // The old frame is only replaced once the new markup is ready, so a re-render after a file change does
    // not leave the container blank, or collapsed to no height, while the file is read.
    this.disconnectResizeObserver();
    this.disconnectStylesheetObserver();
    this.iframeEl = null;
    this.contentWidthStyleEl = null;
    this.lastAppliedWidth = null;
    this.lastAppliedHeight = null;
    this.buttonEl = null;
    this.containerEl.empty();
    this.containerEl.addClass(FRAME_HOST_CLASS);

    // The `FileSystemAdapter` check is a DESKTOP test, not a path-availability one: mobile's
    // `CapacitorAdapter` hands out a full path just as well. What is missing on mobile is the LAUNCH
    // mechanism — Obsidian exposes no way to hand a local file to a browser there, so `window.open` on a
    // `file://` URL does nothing. The button is therefore only offered where clicking it can act.
    if (this.pluginSettingsComponent.settings.shouldShowOpenInExternalBrowserButton && this.app.vault.adapter instanceof FileSystemAdapter) {
      const fullPath = this.app.vault.adapter.getFullPath(this.file.path);
      const fileUrl = buildFileUrl(fullPath);
      this.buttonEl = addOpenInExternalBrowserButton(this.containerEl, () => {
        // `window.open` rather than an Electron `shell` import: Obsidian routes a URL opened with the
        // `_external` target to the SYSTEM browser, so this stays free of a desktop-only import. Without
        // the target the URL would open in an in-app window instead, which is the opposite of the point.
        window.open(fileUrl, '_external');
      }).buttonEl;
    }

    this.applySize();

    const iframeEl = this.containerEl.createEl('iframe', {
      attr: {
        height: '100%',
        width: '100%',
        ...(this.isIsolated && { sandbox: ISOLATED_SANDBOX_TOKENS.join(' ') })
      }
    });
    this.iframeEl = iframeEl;
    this.applyColorScheme();

    iframeEl.addEventListener('load', () => {
      if (this.isIsolated) {
        // The frame script configured itself from its embedded copy; this re-sends the current spec in
        // case it changed between parsing and loading.
        // A frame moved to a pop-out window reloads there and posts to that window.
        this.listenForFrameMessages();
        this.postConfigToFrame();
        this.onFrameLoad?.(null);
        return;
      }
      if (!iframeEl.contentDocument) {
        return;
      }
      this.initIframe(iframeEl.contentDocument);
      this.applySize();
      this.restoreScrollPosition(iframeEl.contentDocument);
      this.onFrameLoad?.(iframeEl.contentDocument);
    });

    // Embed the document via `srcdoc` rather than an object-URL `src`.
    // Reading-view virtualization detaches and re-attaches each embed's DOM on scroll.
    // Re-attaching an iframe reloads it from its source, and an object URL is single-use:
    // It is revoked after the first load, so that reload would resolve to a blank page.
    // `srcdoc` carries the markup on the element itself, so it reloads cleanly every time.
    iframeEl.srcdoc = iframeHtml;
  }

  public override onload(): void {
    super.onload();
    // The file view hands the same container to its source mode once this component is gone.
    this.register(() => {
      this.containerEl.removeClass(FRAME_HOST_CLASS);
    });
    // Obsidian's base color scheme (Settings → Appearance) is independent of the OS color scheme, and
    // emits `css-change` when it toggles. Re-apply so an already-rendered embed follows the switch.
    this.registerEvent(this.app.workspace.on('css-change', () => {
      this.applyColorScheme();
    }));

    // The file behind the embed is often regenerated by a script or a tool while the note is open, and
    // Obsidian re-renders neither an embed of a non-markdown file nor a file view when it changes.
    this.registerEvent(this.app.vault.on('modify', (file) => {
      this.handleFileModified(file);
    }));
    this.register(() => {
      this.reloadAfterChangeDebounced.cancel();
    });
  }

  public setSubpath(subpath: string): void {
    this.subpath = subpath;
    // A new subpath scrolls to its own target, so the scroll position of a pending change reload is dropped.
    this.scrollPositionToRestore = null;
    this.loadFile();
  }

  private applyColorScheme(): void {
    // Setting `color-scheme` on the iframe element propagates into the embedded document, so its
    // `prefers-color-scheme` media queries follow Obsidian's base color scheme rather than the OS one.
    this.iframeEl?.setCssStyles({
      colorScheme: this.app.isDarkMode() ? 'dark' : 'light'
    });
  }

  private applyReportedSize(size: IsolatedFrameSize): void {
    const props: Record<string, string> = {};
    const height = `${String(size.height + this.getButtonSpace())}px`;
    if (this.heightContentKeyword && height !== this.lastAppliedHeight) {
      this.lastAppliedHeight = height;
      props[HEIGHT_ATTRIBUTE] = height;
    }
    const width = `${String(size.width)}px`;
    if (this.widthContentKeyword && width !== this.lastAppliedWidth) {
      this.lastAppliedWidth = width;
      props[WIDTH_ATTRIBUTE] = width;
    }
    if (Object.keys(props).length > 0) {
      this.containerEl.setCssProps(props);
    }
  }

  private applySize(): void {
    const spec = resolveEmbedSize({
      altToken: this.getSizeToken(),
      heightAttribute: this.containerEl.getAttr(HEIGHT_ATTRIBUTE),
      settings: this.pluginSettingsComponent.settings,
      widthAttribute: this.containerEl.getAttr(WIDTH_ATTRIBUTE)
    });
    const decoration = resolveEmbedDecoration(this.pluginSettingsComponent.settings);
    this.widthContentKeyword = getContentKeyword(spec.width);
    this.heightContentKeyword = getContentKeyword(spec.height);

    const props: Record<string, string> = {
      'background': decoration.background,
      'border': decoration.border,
      'border-radius': decoration.borderRadius,
      'max-height': spec.maxHeight,
      'max-width': spec.maxWidth,
      'min-height': spec.minHeight,
      'min-width': spec.minWidth,
      // Clip the iframe's square corners to the rounded box, but only when a radius is set so the
      // default (no radius) keeps the container's natural overflow behavior.
      'overflow': decoration.borderRadius === '' ? '' : 'hidden',
      // Content axes are driven by measure(), which writes them itself once it has a measurement, so
      // an axis on a content keyword is OMITTED here rather than written as `''` — an empty value
      // would clear whatever measure() last put there.
      ...(!this.widthContentKeyword && { [WIDTH_ATTRIBUTE]: spec.width }),
      ...(!this.heightContentKeyword && { [HEIGHT_ATTRIBUTE]: spec.height })
    };
    this.containerEl.setCssProps(props);

    this.configureMeasurement();
  }

  private configureMeasurement(): void {
    this.disconnectResizeObserver();
    this.lastAppliedWidth = null;
    this.lastAppliedHeight = null;

    if (this.isIsolated) {
      this.postConfigToFrame();
      return;
    }

    const iframeDoc = this.iframeEl?.contentDocument;
    if (!iframeDoc) {
      return;
    }

    this.injectContentWidthStyle(iframeDoc);

    if (!this.widthContentKeyword && !this.heightContentKeyword) {
      return;
    }

    const observerWindow = iframeDoc.defaultView ?? window;
    this.resizeObserver = new observerWindow.ResizeObserver(() => {
      this.measure();
    });
    this.resizeObserver.observe(iframeDoc.documentElement);
    this.resizeObserver.observe(iframeDoc.body);
    this.measure();
  }

  private disconnectResizeObserver(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  private disconnectStylesheetObserver(): void {
    this.stylesheetObserver?.disconnect();
    this.stylesheetObserver = null;
  }

  // The height the "Open in external browser" button takes above the frame, margins included: the distance from
  // the top of the container's content box to the frame. A content-fit height adds it, because the frame only
  // gets what the button leaves of the container (see `FRAME_HOST_CLASS`).
  private getButtonSpace(): number {
    if (!this.buttonEl || !this.iframeEl) {
      return 0;
    }
    // Canvas zoom scales both client rects. Undo that scale before subtracting the border and padding or
    // adding the button space to the page height, which are all in layout pixels.
    const containerRect = this.containerEl.getBoundingClientRect();
    const layoutHeight = this.containerEl.offsetHeight;
    const scaleY = layoutHeight > 0 && containerRect.height > 0 ? containerRect.height / layoutHeight : 1;
    const frameOffset = (this.iframeEl.getBoundingClientRect().top - containerRect.top) / scaleY;
    const containerStyle = this.containerEl.win.getComputedStyle(this.containerEl);
    return Math.max(0, Math.ceil(frameOffset - Number.parseFloat(containerStyle.borderTopWidth) - Number.parseFloat(containerStyle.paddingTop)));
  }

  // Obsidian routes a pure-digit size token (`|400`, `|600x200`) into the container's `width`/`height`
  // attributes and resets `alt` to the embed's own file name. Parsing that file name as a size token would
  // mis-read it as a width (`basic.html` -> `width: basic.html`) — invalid CSS the browser silently drops,
  // clobbering the real numeric `width` attribute and falling back to the default width. So an `alt` that is
  // only the file-name fallback is treated as "no token", letting the numeric attributes (or the defaults)
  // win; a genuine non-numeric token (`50%`, `width: max-content`) never equals the file name and is kept.
  private getSizeToken(): string {
    const altValue = this.containerEl.getAttr(ALT_ATTRIBUTE) ?? '';
    return [this.file.basename, this.file.name, this.file.path].includes(altValue) ? '' : altValue;
  }

  private handleFileModified(file: TAbstractFile): void {
    if (file.path === this.file.path || (file instanceof TFile && this.stylesheetUrls.has(normalizeResourceUrl(this.app.vault.getResourcePath(file))))) {
      this.reloadAfterChangeDebounced();
    }
  }

  private handleFrameMessage($event: MessageEvent): void {
    // Only the embed's own frame may size it: every frame on the page posts to the same window. A frame
    // that is gone has no `contentWindow`, and no posted message carries `undefined` as its source.
    if (!this.isIsolated || $event.source !== this.iframeEl?.contentWindow) {
      return;
    }

    const size = parseSizeMessage($event.data);
    if (size) {
      this.applyReportedSize(size);
    }

    const findResult = parseFindResultMessage($event.data);
    if (findResult?.searchId === this.findSearchId) {
      this.findRequest?.onResult(findResult);
    }

    // The page is untrusted and could claim a key press, which takes the focus, so one only counts while the page has
    // the keyboard.
    const key = parseKeyMessage($event.data);
    if (key && this.containerEl.doc.activeElement === this.iframeEl) {
      this.onFrameKey?.(key);
    }
  }

  private initIframe(iframeDoc: HTMLDocument): void {
    this.registerDomEvent(iframeDoc, 'click', ($event) => {
      const iframeWin = iframeDoc.defaultView;
      // `instanceof` has to be tested against the IFRAME's `Element`, not the host document's: the two
      // realms have separate intrinsics, so a node from inside the frame fails the host's check.
      if (!iframeWin || !($event.target instanceof iframeWin.Element)) {
        return;
      }
      const aEl = $event.target.closest('a');
      if (!aEl) {
        return;
      }
      aEl.target = '_blank';
    });

    // Scripts in the document may have added stylesheets of their own while it loaded, and may add more
    // later; both are CSP-blocked exactly like the ones the parsed copy carried.
    const resourceUrl = this.app.vault.getResourcePath(this.file);
    invokeAsyncSafely(async () => this.inlineStylesheetsAsync(iframeDoc, resourceUrl));
    this.observeStylesheets(iframeDoc, resourceUrl);

    const options = this.parseOptions();
    if (!options.id) {
      return;
    }

    // eslint-disable-next-line unicorn/prefer-query-selector -- The id comes from user-authored embed syntax; `querySelector` would throw on one that is not a valid CSS identifier.
    const el = iframeDoc.getElementById(options.id);
    if (!el) {
      return;
    }

    switch (options.mode) {
      case 'extract': {
        extractElement(iframeDoc, el);
        break;
      }
      case 'scroll': {
        const scrollingEl = iframeDoc.scrollingElement ?? iframeDoc.documentElement;
        const rect = el.getBoundingClientRect();
        const scrollingRect = scrollingEl.getBoundingClientRect();
        scrollingEl.scrollBy({
          behavior: 'instant',
          left: rect.left - scrollingRect.left,
          top: rect.top - scrollingRect.top
        });

        // The scroll above lands the target flush against the top of the scroll container, which is
        // exactly where a `position: sticky` header stays pinned — so the target ends up underneath it
        // (issue #14). The overlap can only be measured once the header is in its stuck position, hence
        // the second pass here rather than an offset folded into the scroll above.
        const stickyOverlap = measureStickyOverlap(iframeDoc, el);
        if (stickyOverlap > 0) {
          scrollingEl.scrollBy({
            behavior: 'instant',
            top: -stickyOverlap
          });
        }
        break;
      }
      default: {
        break;
      }
    }
  }

  private injectContentWidthStyle(iframeDoc: HTMLDocument): void {
    if (!this.widthContentKeyword) {
      this.contentWidthStyleEl?.remove();
      this.contentWidthStyleEl = null;
      return;
    }

    const css = `body { width: ${this.widthContentKeyword}; }`;
    if (this.contentWidthStyleEl) {
      this.contentWidthStyleEl.textContent = css;
      return;
    }

    this.contentWidthStyleEl = iframeDoc.head.createEl(STYLE_TAG_NAME, {
      attr: { id: CONTENT_WIDTH_STYLE_ID },
      text: css
    });
  }

  /**
   * Inlines the stylesheets of a document that is about to become, or already is, the embed's iframe content.
   *
   * Failures are absorbed by the reader ({@link readStylesheetTextAsync}, or {@link readIsolatedStylesheetTextAsync} for an isolated page) — an unreachable stylesheet leaves
   * the document as it was rather than failing the whole render.
   */
  private async inlineStylesheetsAsync(doc: Document, baseUrl: string, stylesheetUrls: Set<string> = this.stylesheetUrls, isIsolated = false): Promise<void> {
    const resolver = isIsolated ? new VaultResourceResolver(this.app, this.file) : null;
    await inlineDocumentStylesheetsAsync({
      baseUrl,
      doc,
      readTextAsync: async (url) => {
        // Every stylesheet read, `@import`s included, is one whose change should re-render the embed.
        stylesheetUrls.add(normalizeResourceUrl(url));
        return resolver
          ? readIsolatedStylesheetTextAsync({
            readBinaryAsync: async (file) => this.app.vault.readBinary(file),
            resolver,
            url
          })
          : readStylesheetTextAsync(url);
      }
    });
  }

  private listenForFrameMessages(): void {
    // The frame posts to its parent, which is the window the container lives in: a pop-out window has its own.
    const win = this.containerEl.win;
    if (this.messageWindows.has(win)) {
      return;
    }
    this.messageWindows.add(win);
    this.registerDomEvent(win, 'message', ($event) => {
      this.handleFrameMessage($event);
    });
  }

  private measure(): void {
    const iframeEl = this.iframeEl;
    const iframeDoc = iframeEl?.contentDocument;
    if (!iframeEl || !iframeDoc) {
      return;
    }

    const props: Record<string, string> = {};

    if (this.heightContentKeyword) {
      const previousContainerHeight = this.containerEl.style.height;
      const previousIframeHeight = iframeEl.style.height;
      this.containerEl.style.height = MEASURING_CONTAINER_HEIGHT;
      iframeEl.style.height = MEASURING_IFRAME_HEIGHT;
      const measuredHeight = `${String(iframeDoc.documentElement.scrollHeight + this.getButtonSpace())}px`;
      iframeEl.style.height = previousIframeHeight;
      this.containerEl.style.height = previousContainerHeight;
      if (measuredHeight !== this.lastAppliedHeight) {
        this.lastAppliedHeight = measuredHeight;
        props[HEIGHT_ATTRIBUTE] = measuredHeight;
      }
    }

    if (this.widthContentKeyword) {
      const measuredWidth = `${String(Math.ceil(iframeDoc.body.scrollWidth))}px`;
      if (measuredWidth !== this.lastAppliedWidth) {
        this.lastAppliedWidth = measuredWidth;
        props[WIDTH_ATTRIBUTE] = measuredWidth;
      }
    }

    if (Object.keys(props).length > 0) {
      this.containerEl.setCssProps(props);
    }
  }

  /**
   * Re-runs the inlining pass whenever the embedded document grows a stylesheet after it was parsed.
   *
   * A script in the document can add a `<link rel="stylesheet">` (or flip a preload's `rel` to `stylesheet`)
   * at any time, and that link is CSP-blocked exactly like a static one. The observer runs OUTSIDE the
   * embedded document, so the swap keeps the vault / `requestUrl` reach the document itself does not have.
   *
   * Only `<link>` additions and `<link>` `href`/`rel` changes are acted on, so the `<style>` elements the
   * pass itself inserts cannot retrigger it.
   */
  private observeStylesheets(iframeDoc: HTMLDocument, baseUrl: string): void {
    // Use the framed document's own realm, mirroring `configureMeasurement()`. A document with no browsing
    // context cannot run the scripts that would add a stylesheet, so there is nothing to observe.
    const MutationObserverConstructor = iframeDoc.defaultView?.MutationObserver;
    if (!MutationObserverConstructor) {
      return;
    }

    const observer = new MutationObserverConstructor((mutations) => {
      if (!checkHasStylesheetLinkMutation(mutations)) {
        return;
      }
      invokeAsyncSafely(async () => this.inlineStylesheetsAsync(iframeDoc, baseUrl));
    });
    observer.observe(iframeDoc, {
      attributeFilter: [HREF_ATTRIBUTE, REL_ATTRIBUTE],
      attributes: true,
      childList: true,
      subtree: true
    });
    this.stylesheetObserver = observer;
  }

  private parseOptions(): Options {
    const searchParams = new URLSearchParams(`id=${trimStart({ $string: this.subpath, prefix: '#' })}`);
    return {
      /* v8 ignore start -- The `id` key is always present in the constructed URLSearchParams string, so `get('id')` never returns `null`. */
      id: searchParams.get('id') ?? '',
      /* v8 ignore stop */
      mode: (searchParams.get('mode') ?? 'scroll') as Mode
    };
  }

  private postConfigToFrame(): void {
    this.postToFrame(buildConfigMessage(this.widthContentKeyword));
  }

  private postToFrame(message: Record<string, unknown>): void {
    // The frame has an opaque origin, which no target origin but `*` can name. A message carries only the
    // content-width keyword or what the reader searches this page for, neither of which is a secret from the page.
    this.iframeEl?.contentWindow?.postMessage(message, '*');
  }

  /**
   * Prepares the parsed document for an isolated frame, whose live document the parent cannot reach.
   *
   * `mode=extract` is applied here, to the parsed markup, so it only finds elements present in the file
   * itself; the frame script takes over the scroll target, sizing and link handling.
   */
  private prepareIsolatedDocument(parsedDoc: Document): void {
    this.listenForFrameMessages();

    const options = this.parseOptions();
    if (options.id && options.mode === 'extract') {
      // eslint-disable-next-line unicorn/prefer-query-selector -- The id comes from user-authored embed syntax; `querySelector` would throw on one that is not a valid CSS identifier.
      const el = parsedDoc.getElementById(options.id);
      if (el) {
        extractElement(parsedDoc, el);
      }
    }

    // Resolved here as well as in `applySize()`, because the embedded copy is what the frame starts from.
    const spec = resolveEmbedSize({
      altToken: this.getSizeToken(),
      heightAttribute: this.containerEl.getAttr(HEIGHT_ATTRIBUTE),
      settings: this.pluginSettingsComponent.settings,
      widthAttribute: this.containerEl.getAttr(WIDTH_ATTRIBUTE)
    });

    ensureFindHighlightStyle(parsedDoc);
    parsedDoc.head.createEl('script', {
      text: buildIsolatedFrameScript({
        isMacOS: Platform.isMacOS,
        scrollTargetId: options.mode === 'scroll' ? options.id : '',
        widthContentKeyword: getContentKeyword(spec.width)
      })
    });
  }

  private readScrollPosition(): null | ScrollPosition {
    // An isolated frame's document is out of reach, so its scroll position cannot be read.
    if (this.isIsolated) {
      return null;
    }
    const iframeDoc = this.iframeEl?.contentDocument;
    if (!iframeDoc) {
      return null;
    }
    const scrollingEl = iframeDoc.scrollingElement ?? iframeDoc.documentElement;
    return {
      left: scrollingEl.scrollLeft,
      top: scrollingEl.scrollTop
    };
  }

  private reloadAfterChange(): void {
    // A pending position from an earlier change whose render has not loaded yet is still the one to keep.
    this.scrollPositionToRestore = this.readScrollPosition() ?? this.scrollPositionToRestore;
    this.loadFile();
  }

  private restoreScrollPosition(iframeDoc: HTMLDocument): void {
    const scrollPosition = this.scrollPositionToRestore;
    this.scrollPositionToRestore = null;
    if (!scrollPosition) {
      return;
    }
    const scrollingEl = iframeDoc.scrollingElement ?? iframeDoc.documentElement;
    scrollingEl.scrollTo({
      behavior: 'instant',
      left: scrollPosition.left,
      top: scrollPosition.top
    });
  }
}

/**
 * Checks whether a batch of mutations could have introduced a CSP-blocked stylesheet.
 *
 * Narrowing to `<link>` is what keeps the pass from observing its own work: it replaces links with `<style>`
 * elements, whose insertion is therefore not a trigger.
 *
 * @param mutations - The batch reported by the observer.
 * @returns Whether a `<link>` was added, or an existing one's `href`/`rel` changed.
 */
function checkHasStylesheetLinkMutation(mutations: MutationRecord[]): boolean {
  return mutations.some((mutation) => {
    return mutation.type === 'attributes' ? mutation.target.nodeName === LINK_NODE_NAME : [...mutation.addedNodes].some((node) => node.nodeName === LINK_NODE_NAME);
  });
}

/**
 * Hides everything in a document except one element and the ancestors that hold it.
 *
 * @param doc - The document.
 * @param el - The element to keep.
 */
function extractElement(doc: Document, el: Element): void {
  const random = String(Date.now());
  const extractedClassName = `extracted-${random}`;
  el.addClass(extractedClassName);

  const extractedParentClassName = `extracted-parent-${random}`;

  let parentEl: Element | null = el.parentElement;

  while (parentEl) {
    parentEl.addClass(extractedParentClassName);
    parentEl = parentEl.parentElement;
  }

  const css = `
*:not(.${extractedParentClassName}):not(.${extractedClassName}):not(.${extractedClassName} *) {
  display:none !important;
}
`;

  doc.head.createEl(STYLE_TAG_NAME, {
    text: css
  });
}

/**
 * Normalizes a resource URL for comparison: Obsidian's resource path carries a `?<mtime>` cache buster that
 * a stylesheet URL resolved from the document does not, and the two may escape characters differently.
 *
 * @param url - The URL.
 * @returns The URL without its query and fragment, or the URL itself when it does not parse.
 */
function normalizeResourceUrl(url: string): string {
  try {
    const parsedUrl = new URL(url);
    parsedUrl.search = '';
    parsedUrl.hash = '';
    return parsedUrl.href;
  } catch {
    return url;
  }
}
