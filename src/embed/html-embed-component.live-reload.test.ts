import type {
  App,
  EventRef,
  TAbstractFile
} from 'obsidian';

import { castTo } from '@mnaoumov/typescript-lib/object-utils';
import { strictProxy } from '@mnaoumov/typescript-test-toolkit/strict-proxy';
import { TFile } from 'obsidian';
import {
  afterEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import type { PluginSettingsComponent } from '../settings/plugin-settings-component.ts';

import { PluginSettings } from '../settings/plugin-settings.ts';
import { HtmlEmbedComponent } from './html-embed-component.ts';

vi.mock('../stylesheets/stylesheet-reader.ts', () => ({
  readStylesheetTextAsync: vi.fn().mockResolvedValue('body { color: red; }')
}));

interface Harness {
  readonly component: HtmlEmbedComponent;
  readonly containerEl: HTMLElement;
  readonly fireModify: (file: TAbstractFile) => void;
  readonly readBinary: ReturnType<typeof vi.fn>;
}

interface HarnessParams {
  readonly html?: string;
  readonly isIsolated?: boolean;
}

interface ScrollPositionStub {
  readonly left: number;
  readonly top: number;
}

interface WindowWithApp {
  // eslint-disable-next-line typescript-dev-toolkit/readonly-interface-members -- Tests reassign this member to configure the fixture.
  app: App;
}

const EMBED_PATH = 'folder/file.html';
const STYLESHEET_PATH = 'folder/my style.css';
const RESOURCE_PATHS: Record<string, string> = {
  [EMBED_PATH]: 'app://vault/folder/file.html?1',
  'other.css': 'app://vault/other.css?3',
  [STYLESHEET_PATH]: 'app://vault/folder/my%20style.css?2',
  'weird.css': 'not a url'
};

const DEFAULT_HTML = '<html><head><link rel="stylesheet" href="my%20style.css"></head><body>Hello</body></html>';

function createFile(path: string): TFile {
  return castTo<TFile>(Object.assign(Object.create(TFile.prototype), { basename: 'file', name: path.split('/').pop(), path }));
}

async function createHarness(params: HarnessParams = {}): Promise<Harness> {
  let modifyHandler: ((file: TAbstractFile) => void) | null = null;
  const readBinary = vi.fn().mockResolvedValue(new TextEncoder().encode(params.html ?? DEFAULT_HTML).buffer);
  const app = strictProxy<App>({
    isDarkMode: vi.fn().mockReturnValue(false),
    vault: strictProxy<App['vault']>({
      adapter: strictProxy<App['vault']['adapter']>({}),
      getResourcePath: vi.fn().mockImplementation((file: TFile) => RESOURCE_PATHS[file.path] ?? ''),
      on: vi.fn().mockImplementation((name: string, handler: (file: TAbstractFile) => void) => {
        if (name === 'modify') {
          modifyHandler = handler;
        }
        return castTo<EventRef>({});
      }),
      readBinary
    }),
    workspace: strictProxy<App['workspace']>({
      on: vi.fn().mockReturnValue(castTo<EventRef>({}))
    })
  });
  castTo<WindowWithApp>(window).app = app;

  const settings = new PluginSettings();
  settings.shouldShowOpenInExternalBrowserButton = false;
  settings.shouldIsolateHtmlFiles = params.isIsolated ?? false;

  const containerEl = document.body.createDiv();

  const component = new HtmlEmbedComponent({
    app,
    containerEl,
    file: createFile(EMBED_PATH),
    pluginSettingsComponent: strictProxy<PluginSettingsComponent>({ settings }),
    subpath: ''
  });
  component.load();
  await component.loadFileAsync();

  return {
    component,
    containerEl,
    fireModify: (file): void => {
      if (!modifyHandler) {
        throw new Error('No modify handler registered');
      }
      modifyHandler(file);
    },
    readBinary
  };
}

function getIframe(containerEl: HTMLElement): HTMLIFrameElement {
  const iframeEl = containerEl.querySelector('iframe');
  if (!iframeEl) {
    throw new Error('No iframe rendered');
  }
  return iframeEl;
}

function getScrollingEl(iframeEl: HTMLIFrameElement): Element {
  const doc = iframeEl.contentDocument;
  if (!doc) {
    throw new Error('No content document');
  }
  return doc.scrollingElement ?? doc.documentElement;
}

function stubScroll(iframeEl: HTMLIFrameElement, position: ScrollPositionStub): ReturnType<typeof vi.fn> {
  const scrollingEl = getScrollingEl(iframeEl);
  Object.defineProperties(scrollingEl, {
    scrollLeft: { configurable: true, value: position.left },
    scrollTop: { configurable: true, value: position.top }
  });
  const scrollTo = vi.fn();
  Object.defineProperty(scrollingEl, 'scrollTo', { configurable: true, value: scrollTo });
  return scrollTo;
}

afterEach(() => {
  document.body.empty();
  vi.restoreAllMocks();
});

describe('HtmlEmbedComponent live reload', () => {
  it('should re-render once after a burst of changes to its own file', async () => {
    const { component, containerEl, fireModify, readBinary } = await createHarness();
    const firstIframeEl = getIframe(containerEl);

    fireModify(createFile(EMBED_PATH));
    fireModify(createFile(EMBED_PATH));
    fireModify(createFile(EMBED_PATH));

    await vi.waitFor(() => {
      expect(getIframe(containerEl)).not.toBe(firstIframeEl);
    });
    expect(readBinary).toHaveBeenCalledTimes(2);
    expect(containerEl.querySelectorAll('iframe')).toHaveLength(1);

    component.unload();
  });

  it('should re-render when a stylesheet the document linked changes', async () => {
    const { component, containerEl, fireModify, readBinary } = await createHarness();
    const firstIframeEl = getIframe(containerEl);

    fireModify(createFile(STYLESHEET_PATH));

    await vi.waitFor(() => {
      expect(getIframe(containerEl)).not.toBe(firstIframeEl);
    });
    expect(readBinary).toHaveBeenCalledTimes(2);

    component.unload();
  });

  it('should ignore changes to unrelated files, folders and files whose resource path does not parse', async () => {
    const { component, fireModify, readBinary } = await createHarness();

    fireModify(createFile('other.css'));
    fireModify(createFile('weird.css'));
    fireModify(castTo<TAbstractFile>({ path: 'folder' }));

    await new Promise((resolve) => {
      setTimeout(resolve, 500);
    });
    expect(readBinary).toHaveBeenCalledTimes(1);

    component.unload();
  });

  it('should not re-render after the component is unloaded', async () => {
    const { component, fireModify, readBinary } = await createHarness();

    fireModify(createFile(EMBED_PATH));
    component.unload();

    await new Promise((resolve) => {
      setTimeout(resolve, 500);
    });
    expect(readBinary).toHaveBeenCalledTimes(1);
  });

  it('should keep the scroll position across a change re-render', async () => {
    const { component, containerEl, fireModify } = await createHarness();
    const firstIframeEl = getIframe(containerEl);
    firstIframeEl.dispatchEvent(new Event('load'));
    stubScroll(firstIframeEl, { left: 12, top: 345 });

    fireModify(createFile(EMBED_PATH));
    await vi.waitFor(() => {
      expect(getIframe(containerEl)).not.toBe(firstIframeEl);
    });

    const secondIframeEl = getIframe(containerEl);
    const scrollTo = stubScroll(secondIframeEl, { left: 0, top: 0 });
    secondIframeEl.dispatchEvent(new Event('load'));
    expect(scrollTo).toHaveBeenCalledWith({ behavior: 'instant', left: 12, top: 345 });

    // The position is restored once, not on every later reload of the same frame.
    scrollTo.mockClear();
    secondIframeEl.dispatchEvent(new Event('load'));
    expect(scrollTo).not.toHaveBeenCalled();

    component.unload();
  });

  it('should drop a pending scroll position when the subpath changes', async () => {
    const { component, containerEl, fireModify } = await createHarness();
    const firstIframeEl = getIframe(containerEl);
    firstIframeEl.dispatchEvent(new Event('load'));
    stubScroll(firstIframeEl, { left: 0, top: 345 });

    fireModify(createFile(EMBED_PATH));
    await vi.waitFor(() => {
      expect(getIframe(containerEl)).not.toBe(firstIframeEl);
    });
    const secondIframeEl = getIframe(containerEl);

    component.setSubpath('#missing');
    await vi.waitFor(() => {
      expect(getIframe(containerEl)).not.toBe(secondIframeEl);
    });

    const thirdIframeEl = getIframe(containerEl);
    const scrollTo = stubScroll(thirdIframeEl, { left: 0, top: 0 });
    thirdIframeEl.dispatchEvent(new Event('load'));
    expect(scrollTo).not.toHaveBeenCalled();

    component.unload();
  });

  it('should keep the earlier pending position when a second change arrives before the frame loaded', async () => {
    const { component, containerEl, fireModify } = await createHarness();
    const firstIframeEl = getIframe(containerEl);
    firstIframeEl.dispatchEvent(new Event('load'));
    stubScroll(firstIframeEl, { left: 0, top: 345 });

    fireModify(createFile(EMBED_PATH));
    await vi.waitFor(() => {
      expect(getIframe(containerEl)).not.toBe(firstIframeEl);
    });

    // The second frame has not loaded yet, so it has no document whose scroll position could be read.
    const secondIframeEl = getIframe(containerEl);
    Object.defineProperty(secondIframeEl, 'contentDocument', { configurable: true, value: null });
    fireModify(createFile(EMBED_PATH));
    await vi.waitFor(() => {
      expect(getIframe(containerEl)).not.toBe(secondIframeEl);
    });

    const thirdIframeEl = getIframe(containerEl);
    const scrollTo = stubScroll(thirdIframeEl, { left: 0, top: 0 });
    thirdIframeEl.dispatchEvent(new Event('load'));
    expect(scrollTo).toHaveBeenCalledWith({ behavior: 'instant', left: 0, top: 345 });

    component.unload();
  });

  it('should not read the scroll position of an isolated frame', async () => {
    const { component, containerEl, fireModify, readBinary } = await createHarness({ isIsolated: true });
    const firstIframeEl = getIframe(containerEl);

    fireModify(createFile(EMBED_PATH));
    await vi.waitFor(() => {
      expect(getIframe(containerEl)).not.toBe(firstIframeEl);
    });
    expect(readBinary).toHaveBeenCalledTimes(2);

    component.unload();
  });

  it('should let only the newest of two overlapping renders replace the frame', async () => {
    const { component, containerEl, readBinary } = await createHarness();
    const encoder = new TextEncoder();
    const slowRead = Promise.withResolvers<ArrayBuffer>();
    readBinary.mockReturnValueOnce(slowRead.promise);
    readBinary.mockResolvedValueOnce(encoder.encode('<html><body>NEW</body></html>').buffer);

    const slowRender = component.loadFileAsync();
    await component.loadFileAsync();
    expect(getIframe(containerEl).srcdoc).toContain('NEW');

    slowRead.resolve(encoder.encode('<html><body>OLD</body></html>').buffer);
    await slowRender;

    expect(containerEl.querySelectorAll('iframe')).toHaveLength(1);
    expect(getIframe(containerEl).srcdoc).toContain('NEW');

    component.unload();
  });
});
