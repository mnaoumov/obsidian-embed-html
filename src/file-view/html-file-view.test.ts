import type {
  KeymapContext,
  KeymapEventListener,
  TFile,
  WorkspaceLeaf
} from 'obsidian';

import { noopAsync } from '@mnaoumov/typescript-lib/function';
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
  getFrameDocument: ReturnType<typeof vi.fn>;
  // eslint-disable-next-line typescript-dev-toolkit/readonly-interface-members -- Tests reassign this member to configure the fixture.
  isFrameIsolated: ReturnType<typeof vi.fn>;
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
    component.isFrameIsolated = vi.fn().mockReturnValue(false);
    component.loadFileAsync = vi.fn(noopAsync);
    component.setSubpath = vi.fn();
    return component;
  })
}));

// eslint-disable-next-line import-x/first, import-x/imports-first -- vi.mock must precede imports.
import { HtmlEmbedComponent } from '../embed/html-embed-component.ts';
// eslint-disable-next-line import-x/first, import-x/imports-first -- vi.mock must precede imports.
import { HtmlFileView } from './html-file-view.ts';

let pluginSettingsComponent: PluginSettingsComponent;
let leaf: WorkspaceLeaf;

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

  it('should use empty string when ephemeral state has no subpath', async () => {
    const view = new HtmlFileView(leaf, pluginSettingsComponent);
    await view.onLoadFile(strictProxy<TFile>({}));

    const embed = embedInstance();
    view.setEphemeralState({});

    expect(embed.setSubpath).toHaveBeenCalledExactlyOnceWith('');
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

      expect(findTarget.getDocument()).toBeNull();
      expect(findTarget.isIsolated()).toBe(false);

      await view.onLoadFile(strictProxy<TFile>({}));
      const frameDoc = document.implementation.createHTMLDocument();
      embedInstance().getFrameDocument.mockReturnValue(frameDoc);
      embedInstance().isFrameIsolated.mockReturnValue(true);

      expect(findTarget.getDocument()).toBe(frameDoc);
      expect(findTarget.isIsolated()).toBe(true);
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

function frameLoad(doc: Document): void {
  const params = vi.mocked(HtmlEmbedComponent).mock.calls[0]?.[0];
  params?.onFrameLoad?.(doc);
}

async function loadViewAsync(): Promise<HtmlFileView> {
  const view = new HtmlFileView(leaf, pluginSettingsComponent);
  view.load();
  await view.onLoadFile(strictProxy<TFile>({}));
  return view;
}

function pressKey(doc: Document, init: KeyboardEventInit): KeyboardEvent {
  const $event = new KeyboardEvent('keydown', { cancelable: true, ...init });
  doc.dispatchEvent($event);
  return $event;
}
