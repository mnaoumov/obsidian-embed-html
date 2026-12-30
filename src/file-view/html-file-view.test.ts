import type {
  KeymapContext,
  KeymapEventListener,
  TFile,
  WorkspaceLeaf
} from 'obsidian';
import type { MockInstance } from 'vitest';

import { initI18N } from '@mnaoumov/obsidian-lib/i18n/i18n';
import {
  noop,
  noopAsync
} from '@mnaoumov/typescript-lib/function';
import { castTo } from '@mnaoumov/typescript-lib/object-utils';
import { strictProxy } from '@mnaoumov/typescript-test-toolkit/strict-proxy';
import {
  Component,
  Platform,
  Scope
} from 'obsidian';
import { App } from 'obsidian-test-mocks/obsidian';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import type { PluginSettingsComponent } from '../settings/plugin-settings-component.ts';
import type { FindTarget } from './find-bar-component.ts';

interface EmbedStub extends Component {
  // eslint-disable-next-line typescript-dev-toolkit/readonly-interface-members -- Tests reassign this member to configure the fixture.
  find: ReturnType<typeof vi.fn>;
  // eslint-disable-next-line typescript-dev-toolkit/readonly-interface-members -- Tests reassign this member to configure the fixture.
  getFrameDocument: ReturnType<typeof vi.fn>;
  // eslint-disable-next-line typescript-dev-toolkit/readonly-interface-members -- Tests reassign this member to configure the fixture.
  loadFileAsync: ReturnType<typeof vi.fn>;
  // eslint-disable-next-line typescript-dev-toolkit/readonly-interface-members -- Tests reassign this member to configure the fixture.
  setSubpath: ReturnType<typeof vi.fn>;
}

interface FindBarWithTarget {
  readonly findTarget: FindTarget;
}

vi.mock('../embed/html-embed-component.ts', () => ({
  // eslint-disable-next-line prefer-arrow-callback, func-names -- mock must be constructable with `new` and return a loadable Component.
  HtmlEmbedComponent: vi.fn(function (): Component {
    const component = castTo<EmbedStub>(new Component());
    component.getFrameDocument = vi.fn().mockReturnValue(null);
    component.find = vi.fn().mockReturnValue(null);
    component.loadFileAsync = vi.fn(noopAsync);
    component.setSubpath = vi.fn();
    return component;
  })
}));

// eslint-disable-next-line import-x/first -- vi.mock must precede imports.
import { HtmlEmbedComponent } from '../embed/html-embed-component.ts';
// eslint-disable-next-line import-x/first -- vi.mock must precede imports.
import { translationsMap } from '../i18n/translations-map.ts';
// eslint-disable-next-line import-x/first -- vi.mock must precede imports.
import {
  HtmlFileView,
  SOURCE_MODE_CLASS
} from './html-file-view.ts';
// eslint-disable-next-line import-x/first -- vi.mock must precede imports.
import { HTML_SOURCE_CLASS } from './html-source-renderer.ts';

let pluginSettingsComponent: PluginSettingsComponent;
let leaf: WorkspaceLeaf;

beforeAll(async () => {
  await initI18N(translationsMap);
});

describe('HtmlFileView', () => {
  it('should have correct VIEW_TYPE', () => {
    expect(HtmlFileView.VIEW_TYPE).toBe('html-file-view');
  });

  it('should return VIEW_TYPE from getViewType', () => {
    const view = new HtmlFileView(leaf, pluginSettingsComponent);
    expect(view.getViewType()).toBe('html-file-view');
  });

  it('should create HtmlEmbedComponent and load file on onLoadFile', async () => {
    const view = new HtmlFileView(leaf, pluginSettingsComponent);
    const file = strictProxy<TFile>({});
    const addChildSpy = vi.spyOn(view, 'addChild');

    await view.onLoadFile(file);

    expect(vi.mocked(HtmlEmbedComponent)).toHaveBeenCalledOnce();
    const params = vi.mocked(HtmlEmbedComponent).mock.calls[0]?.[0];
    expect(params?.app).toBe(view.app);
    expect(params?.containerEl).toBe(view.contentEl);
    expect(params?.file).toBe(file);
    expect(params?.pluginSettingsComponent).toBe(pluginSettingsComponent);
    expect(params?.subpath).toBe('');

    const embed = embedInstance();
    expect(addChildSpy).toHaveBeenCalledExactlyOnceWith(embed);
    expect(embed.loadFileAsync).toHaveBeenCalledOnce();
  });

  it('should drop the embed of the previous file when another file opens in the view', async () => {
    const view = new HtmlFileView(leaf, pluginSettingsComponent);
    await view.onLoadFile(strictProxy<TFile>({}));
    const firstEmbed = embedInstance();
    const removeChildSpy = vi.spyOn(view, 'removeChild');

    await view.onLoadFile(strictProxy<TFile>({}));

    expect(removeChildSpy).toHaveBeenCalledExactlyOnceWith(firstEmbed);
  });

  it('should delegate setEphemeralState to htmlEmbedComponent', async () => {
    const view = new HtmlFileView(leaf, pluginSettingsComponent);
    await view.onLoadFile(strictProxy<TFile>({}));

    const embed = embedInstance();
    view.setEphemeralState({ subpath: '#test' });

    expect(embed.setSubpath).toHaveBeenCalledExactlyOnceWith('#test');
  });

  it('should drop the subpath when a later ephemeral state has none', async () => {
    const view = new HtmlFileView(leaf, pluginSettingsComponent);
    await view.onLoadFile(strictProxy<TFile>({}));

    const embed = embedInstance();
    view.setEphemeralState({ subpath: '#test' });
    view.setEphemeralState({});

    expect(embed.setSubpath).toHaveBeenCalledTimes(2);
    expect(embed.setSubpath).toHaveBeenLastCalledWith('');
  });

  it('should not render the page a second time when neither it nor the ephemeral state has a subpath', async () => {
    const view = new HtmlFileView(leaf, pluginSettingsComponent);
    await view.onLoadFile(strictProxy<TFile>({}));

    const embed = embedInstance();
    view.setEphemeralState({});

    expect(embed.setSubpath).not.toHaveBeenCalled();
  });

  it('should follow the same subpath again', async () => {
    const view = new HtmlFileView(leaf, pluginSettingsComponent);
    await view.onLoadFile(strictProxy<TFile>({}));

    const embed = embedInstance();
    view.setEphemeralState({ subpath: '#test' });
    view.setEphemeralState({ subpath: '#test' });

    expect(embed.setSubpath).toHaveBeenCalledTimes(2);
  });

  it('should show the decoded source and drop the embed when toggled to source mode', async () => {
    const view = new HtmlFileView(leaf, pluginSettingsComponent);
    const file = strictProxy<TFile>({ path: 'page.html' });
    view.file = file;
    mockSource(view, '<p class="x">Привіт</p>');
    view.contentEl.setCssProps({ height: '300px' });
    await view.onLoadFile(file);
    const embed = embedInstance();
    const removeChildSpy = vi.spyOn(view, 'removeChild');

    await view.toggleSourceModeAsync();

    expect(view.isSourceMode).toBe(true);
    expect(removeChildSpy).toHaveBeenCalledExactlyOnceWith(embed);
    expect(view.contentEl.hasClass(SOURCE_MODE_CLASS)).toBe(true);
    expect(view.contentEl.style.height).toBe('');
    expect(view.contentEl.querySelector(`.${HTML_SOURCE_CLASS} pre`)?.textContent).toBe('<p class="x">Привіт</p>');
    expect(view.getState()['isSourceMode']).toBe(true);
  });

  it('should render the page again, at the last subpath, when toggled back', async () => {
    const view = new HtmlFileView(leaf, pluginSettingsComponent);
    const file = strictProxy<TFile>({ path: 'page.html' });
    view.file = file;
    mockSource(view, '<p>x</p>');
    await view.onLoadFile(file);
    view.setEphemeralState({ subpath: '#part' });

    await view.toggleSourceModeAsync();
    await view.toggleSourceModeAsync();

    expect(view.isSourceMode).toBe(false);
    expect(view.contentEl.hasClass(SOURCE_MODE_CLASS)).toBe(false);
    expect(vi.mocked(HtmlEmbedComponent)).toHaveBeenCalledTimes(2);
    expect(vi.mocked(HtmlEmbedComponent).mock.calls[1]?.[0].subpath).toBe('#part');
    expect(view.getState()['isSourceMode']).toBe(false);
  });

  it('should toggle from the header action and swap its label', async () => {
    const actionEl = createDiv();
    let onActionClick: ($event: MouseEvent) => unknown = noop;
    vi.spyOn(HtmlFileView.prototype, 'addAction').mockImplementationOnce((_icon, title, callback) => {
      onActionClick = callback;
      actionEl.setAttribute('aria-label', title);
      return actionEl;
    });
    const view = new HtmlFileView(leaf, pluginSettingsComponent);
    const file = strictProxy<TFile>({ path: 'page.html' });
    view.file = file;
    mockSource(view, '<p>x</p>');
    await view.onLoadFile(file);
    expect(actionEl.getAttribute('aria-label')).toBe('Show source');

    onActionClick(new MouseEvent('click'));

    await vi.waitFor(() => {
      expect(view.contentEl.querySelector(`.${HTML_SOURCE_CLASS}`)).not.toBeNull();
    });
    expect(actionEl.getAttribute('aria-label')).toBe('Show rendered page');
  });

  it('should only flip the mode when toggled with no file', async () => {
    const view = new HtmlFileView(leaf, pluginSettingsComponent);

    await view.toggleSourceModeAsync();

    expect(view.isSourceMode).toBe(true);
    expect(vi.mocked(HtmlEmbedComponent)).not.toHaveBeenCalled();
  });

  it('should re-render the source when the file changes, keeping the scroll position', async () => {
    const view = new HtmlFileView(leaf, pluginSettingsComponent);
    view.load();
    const file = strictProxy<TFile>({ path: 'page.html' });
    view.file = file;
    const readBinary = mockSource(view, '<p>old</p>');
    await view.onLoadFile(file);
    await view.toggleSourceModeAsync();
    const oldSourceEl = view.contentEl.querySelector<HTMLElement>(`.${HTML_SOURCE_CLASS}`);
    if (oldSourceEl) {
      oldSourceEl.scrollTop = 40;
    }
    readBinary.mockResolvedValue(encode('<p>new</p>'));

    view.app.vault.trigger('modify', file);
    await vi.waitFor(() => {
      expect(view.contentEl.querySelector(`.${HTML_SOURCE_CLASS} pre`)?.textContent).toBe('<p>new</p>');
    });
    expect(view.contentEl.querySelector<HTMLElement>(`.${HTML_SOURCE_CLASS}`)?.scrollTop).toBe(40);
  });

  it('should open another file at the top, without the subpath of the previous file', async () => {
    const view = new HtmlFileView(leaf, pluginSettingsComponent);
    const file = strictProxy<TFile>({ path: 'page.html' });
    const otherFile = strictProxy<TFile>({ path: 'other.html' });
    view.file = file;
    mockSource(view, '<p>x</p>');
    await view.onLoadFile(file);
    view.setEphemeralState({ subpath: '#part' });
    await view.toggleSourceModeAsync();
    const oldSourceEl = view.contentEl.querySelector<HTMLElement>(`.${HTML_SOURCE_CLASS}`);
    if (oldSourceEl) {
      oldSourceEl.scrollTop = 40;
    }

    view.file = otherFile;
    await view.onLoadFile(otherFile);
    expect(view.contentEl.querySelector<HTMLElement>(`.${HTML_SOURCE_CLASS}`)?.scrollTop).toBe(0);

    await view.toggleSourceModeAsync();
    expect(vi.mocked(HtmlEmbedComponent).mock.calls.at(-1)?.[0].subpath).toBe('');
  });
  it('should ignore a change to another file or in rendered mode', async () => {
    const view = new HtmlFileView(leaf, pluginSettingsComponent);
    view.load();
    const file = strictProxy<TFile>({ path: 'page.html' });
    view.file = file;
    const readBinary = mockSource(view, '<p>x</p>');
    await view.onLoadFile(file);

    view.app.vault.trigger('modify', file);
    await view.toggleSourceModeAsync();
    readBinary.mockClear();
    view.app.vault.trigger('modify', strictProxy<TFile>({}));

    expect(readBinary).not.toHaveBeenCalled();
  });

  it('should drop a stale source render that a newer one overtook', async () => {
    const view = new HtmlFileView(leaf, pluginSettingsComponent);
    await view.setState({ isSourceMode: true }, { history: false });
    const file = strictProxy<TFile>({ path: 'page.html' });
    view.file = file;
    let resolveSlowRead: (data: ArrayBuffer) => void = noop;
    const readBinary = vi.spyOn(view.app.vault, 'readBinary').mockImplementationOnce(async () =>
      new Promise<ArrayBuffer>((resolve) => {
        resolveSlowRead = resolve;
      })
    );
    readBinary.mockResolvedValue(encode('<p>new</p>'));

    const slowRender = view.onLoadFile(file);
    await vi.waitFor(() => {
      expect(readBinary).toHaveBeenCalledOnce();
    });
    await view.toggleSourceModeAsync();
    await view.toggleSourceModeAsync();
    resolveSlowRead(encode('<p>old</p>'));
    await slowRender;

    expect(view.contentEl.querySelector(`.${HTML_SOURCE_CLASS} pre`)?.textContent).toBe('<p>new</p>');
  });

  it('should restore the source mode from the view state', async () => {
    const view = new HtmlFileView(leaf, pluginSettingsComponent);
    mockSource(view, '<p>x</p>');

    await view.setState({ isSourceMode: true }, { history: false });
    expect(view.isSourceMode).toBe(true);

    const file = strictProxy<TFile>({ path: 'page.html' });
    view.file = file;
    await view.setState({ isSourceMode: false }, { history: false });
    expect(view.isSourceMode).toBe(false);
    expect(vi.mocked(HtmlEmbedComponent)).toHaveBeenCalledOnce();

    await view.setState(null, { history: false });
    expect(view.isSourceMode).toBe(false);
    expect(vi.mocked(HtmlEmbedComponent)).toHaveBeenCalledOnce();
  });

  it('should not crash when setEphemeralState is called before onLoadFile', () => {
    const view = new HtmlFileView(leaf, pluginSettingsComponent);

    expect(() => {
      view.setEphemeralState({ subpath: '#test' });
    }).not.toThrow();
  });

  describe('find', () => {
    it('should place the find bar between the header and the content', () => {
      const view = new HtmlFileView(leaf, pluginSettingsComponent);

      expect(view.findBarComponent.el.parentElement).toBe(view.containerEl);
      expect(view.findBarComponent.el.nextElementSibling).toBe(view.contentEl);
    });

    it('should open the find bar on Mod+F through the view scope', () => {
      const registerSpy = vi.spyOn(Scope.prototype, 'register');
      const view = new HtmlFileView(leaf, pluginSettingsComponent);
      const openFindSpy = vi.spyOn(view, 'openFind');

      expect(view.scope).toBeInstanceOf(Scope);
      const call = registerSpy.mock.calls.find(([modifiers, key]) => key === 'f' && (modifiers?.includes('Mod') ?? false));
      const listener = castTo<KeymapEventListener | undefined>(call?.[2]);
      const result: unknown = listener?.(new KeyboardEvent('keydown'), castTo<KeymapContext>({}));

      expect(result).toBe(false);
      expect(openFindSpy).toHaveBeenCalledOnce();
    });

    it('should add a find action to the view header', () => {
      const view = new HtmlFileView(leaf, pluginSettingsComponent);
      const addActionSpy = vi.spyOn(view, 'addAction');
      const openFindSpy = vi.spyOn(view, 'openFind');

      view.onload();

      expect(addActionSpy).toHaveBeenCalledWith('search', 'Find in page', expect.any(Function));
      const callback = addActionSpy.mock.calls[0]?.[2];
      callback?.(new MouseEvent('click'));
      expect(openFindSpy).toHaveBeenCalledOnce();
    });

    it('should search for the text selected in the page', async () => {
      const view = new HtmlFileView(leaf, pluginSettingsComponent);
      await view.onLoadFile(strictProxy<TFile>({}));
      embedInstance().getFrameDocument.mockReturnValue(createSelectionDocument('selected'));
      const openSpy = vi.spyOn(view.findBarComponent, 'open');

      view.openFind();

      expect(openSpy).toHaveBeenCalledExactlyOnceWith('selected');
    });

    it('should not search for a selection that spans lines', async () => {
      const view = new HtmlFileView(leaf, pluginSettingsComponent);
      await view.onLoadFile(strictProxy<TFile>({}));
      embedInstance().getFrameDocument.mockReturnValue(createSelectionDocument('one\ntwo'));
      const openSpy = vi.spyOn(view.findBarComponent, 'open');

      view.openFind();

      expect(openSpy).toHaveBeenCalledExactlyOnceWith('');
    });

    it('should open the find bar with no query before a file is loaded', () => {
      const view = new HtmlFileView(leaf, pluginSettingsComponent);
      const openSpy = vi.spyOn(view.findBarComponent, 'open');

      view.openFind();

      expect(openSpy).toHaveBeenCalledExactlyOnceWith('');
    });

    it('should tell the find bar what it can reach', async () => {
      const view = new HtmlFileView(leaf, pluginSettingsComponent);
      const findTarget = castTo<FindBarWithTarget>(view.findBarComponent).findTarget;

      const findRequest = { onResult: noop, preferredIndex: 0, query: 'x' };
      expect(findTarget.find(findRequest)).toBeNull();
      expect(findTarget.getUnavailableText()).toBeNull();

      await view.onLoadFile(strictProxy<TFile>({}));
      const session = { clear: noop, navigate: noop };
      embedInstance().find.mockReturnValue(session);

      expect(findTarget.find(findRequest)).toBe(session);
      expect(embedInstance().find).toHaveBeenCalledExactlyOnceWith(findRequest);
      expect(findTarget.getUnavailableText()).toBeNull();
    });

    it('should say find is unavailable in source mode, and search again once the source replaces the page', async () => {
      const view = new HtmlFileView(leaf, pluginSettingsComponent);
      const file = strictProxy<TFile>({ path: 'page.html' });
      view.file = file;
      mockSource(view, '<p>x</p>');
      await view.onLoadFile(file);
      const rerunSpy = vi.spyOn(view.findBarComponent, 'rerun');

      await view.toggleSourceModeAsync();

      const findTarget = castTo<FindBarWithTarget>(view.findBarComponent).findTarget;
      expect(findTarget.find({ onResult: noop, preferredIndex: 0, query: 'x' })).toBeNull();
      expect(findTarget.getUnavailableText()).toBe('Not available in source view');
      expect(rerunSpy).toHaveBeenCalledOnce();
    });

    it('should open the find bar on Ctrl+F pressed inside the frame, and search again after each load', async () => {
      const view = await loadViewAsync();
      const openFindSpy = vi.spyOn(view, 'openFind');
      const rerunSpy = vi.spyOn(view.findBarComponent, 'rerun');
      const frameDoc = document.implementation.createHTMLDocument();

      frameLoad(frameDoc);
      expect(rerunSpy).toHaveBeenCalledOnce();

      const $event = pressKey(frameDoc, { ctrlKey: true, key: 'F' });
      expect(openFindSpy).toHaveBeenCalledOnce();
      expect($event.defaultPrevented).toBe(true);
    });

    it('should open the find bar on Cmd+F inside the frame on macOS', async () => {
      const view = await loadViewAsync();
      const openFindSpy = vi.spyOn(view, 'openFind');
      const frameDoc = document.implementation.createHTMLDocument();
      frameLoad(frameDoc);
      vi.spyOn(Platform, 'isMacOS', 'get').mockReturnValue(true);

      pressKey(frameDoc, { ctrlKey: true, key: 'f' });
      expect(openFindSpy).not.toHaveBeenCalled();
      pressKey(frameDoc, { key: 'f', metaKey: true });
      expect(openFindSpy).toHaveBeenCalledOnce();
    });

    it('should ignore Mod+F with other modifiers and other keys inside the frame', async () => {
      const view = await loadViewAsync();
      const openFindSpy = vi.spyOn(view, 'openFind');
      const frameDoc = document.implementation.createHTMLDocument();
      frameLoad(frameDoc);

      pressKey(frameDoc, { altKey: true, ctrlKey: true, key: 'f' });
      pressKey(frameDoc, { ctrlKey: true, key: 'f', shiftKey: true });
      pressKey(frameDoc, { key: 'f' });
      const escapeEvent = pressKey(frameDoc, { key: 'Escape' });

      expect(openFindSpy).not.toHaveBeenCalled();
      expect(escapeEvent.defaultPrevented).toBe(false);
    });

    it('should close an open find bar on Escape inside the frame', async () => {
      const view = await loadViewAsync();
      const frameDoc = document.implementation.createHTMLDocument();
      frameLoad(frameDoc);
      view.findBarComponent.open();

      const $event = pressKey(frameDoc, { key: 'Escape' });

      expect(view.findBarComponent.isOpen()).toBe(false);
      expect($event.defaultPrevented).toBe(true);
    });

    it('should act on the keys an isolated frame reports', async () => {
      const view = await loadViewAsync();
      const openSpy = vi.spyOn(view.findBarComponent, 'open');
      const params = vi.mocked(HtmlEmbedComponent).mock.calls[0]?.[0];

      params?.onFrameKey?.({ key: 'find', selectedText: 'selected' });
      expect(openSpy).toHaveBeenLastCalledWith('selected');
      params?.onFrameKey?.({ key: 'find', selectedText: 'one\ntwo' });
      expect(openSpy).toHaveBeenLastCalledWith('');

      params?.onFrameKey?.({ key: 'escape', selectedText: '' });
      expect(view.findBarComponent.isOpen()).toBe(false);
    });

    it('should search again and drop the key listener when an isolated frame loads', async () => {
      const view = await loadViewAsync();
      const openFindSpy = vi.spyOn(view, 'openFind');
      const rerunSpy = vi.spyOn(view.findBarComponent, 'rerun');
      const frameDoc = document.implementation.createHTMLDocument();
      frameLoad(frameDoc);

      frameLoad(null);

      expect(rerunSpy).toHaveBeenCalledTimes(2);
      pressKey(frameDoc, { ctrlKey: true, key: 'f' });
      expect(openFindSpy).not.toHaveBeenCalled();
    });

    it('should move the key listener to the new document after a reload, and drop it on unload', async () => {
      const view = await loadViewAsync();
      const openFindSpy = vi.spyOn(view, 'openFind');
      const firstDoc = document.implementation.createHTMLDocument();
      const secondDoc = document.implementation.createHTMLDocument();
      frameLoad(firstDoc);
      frameLoad(secondDoc);

      pressKey(firstDoc, { ctrlKey: true, key: 'f' });
      expect(openFindSpy).not.toHaveBeenCalled();
      pressKey(secondDoc, { ctrlKey: true, key: 'f' });
      expect(openFindSpy).toHaveBeenCalledOnce();

      view.unload();
      pressKey(secondDoc, { ctrlKey: true, key: 'f' });
      expect(openFindSpy).toHaveBeenCalledOnce();
    });
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.clearAllMocks();

  const app = App.createConfigured__();
  leaf = app.workspace.getLeaf().asOriginalType3__();
  pluginSettingsComponent = strictProxy<PluginSettingsComponent>({});
});

function createSelectionDocument(selectedText: string): Document {
  return castTo<Document>({
    getSelection: (): unknown => ({ toString: (): string => selectedText })
  });
}

function embedInstance(): EmbedStub {
  return castTo<EmbedStub>(vi.mocked(HtmlEmbedComponent).mock.results[0]?.value);
}

function encode(text: string): ArrayBuffer {
  return new TextEncoder().encode(text).slice().buffer;
}

function frameLoad(doc: Document | null): void {
  const params = vi.mocked(HtmlEmbedComponent).mock.calls[0]?.[0];
  params?.onFrameLoad?.(doc);
}

async function loadViewAsync(): Promise<HtmlFileView> {
  const view = new HtmlFileView(leaf, pluginSettingsComponent);
  view.load();
  await view.onLoadFile(strictProxy<TFile>({}));
  return view;
}

function mockSource(view: HtmlFileView, source: string): MockInstance<(file: TFile) => Promise<ArrayBuffer>> {
  return vi.spyOn(view.app.vault, 'readBinary').mockResolvedValue(encode(source));
}

function pressKey(doc: Document, init: KeyboardEventInit): KeyboardEvent {
  const $event = new KeyboardEvent('keydown', { cancelable: true, ...init });
  doc.dispatchEvent($event);
  return $event;
}
