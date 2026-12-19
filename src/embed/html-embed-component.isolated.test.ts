import type {
  App,
  EventRef,
  TFile
} from 'obsidian';

import { castTo } from '@mnaoumov/typescript-lib/object-utils';
import { strictProxy } from '@mnaoumov/typescript-test-toolkit/strict-proxy';
import { FileSystemAdapter } from 'obsidian-test-mocks/obsidian';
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
import {
  CONFIG_MESSAGE_CHANNEL,
  FIND_MESSAGE_CHANNEL,
  FIND_RESULT_MESSAGE_CHANNEL,
  KEY_MESSAGE_CHANNEL,
  SIZE_MESSAGE_CHANNEL
} from './isolated-frame.ts';

interface Harness {
  readonly component: HtmlEmbedComponent;
  readonly containerEl: HTMLElement;
  readonly iframeEl: HTMLIFrameElement;
  readonly onFrameKey: ReturnType<typeof vi.fn>;
  readonly onFrameLoad: ReturnType<typeof vi.fn>;
  readonly parsed: Document;
}

interface HarnessParams {
  readonly alt?: string;
  readonly hasButton?: boolean;
  readonly html?: string;
  readonly isIsolated?: boolean;
  readonly subpath?: string;
  readonly vaultFiles?: Record<string, string>;
}

interface WindowWithApp {
  // eslint-disable-next-line typescript-dev-toolkit/readonly-interface-members -- Tests reassign this member to configure the fixture.
  app: App;
}

const DEFAULT_HTML = '<html><head></head><body><div id="keep">Keep</div><p id="drop">Drop</p></body></html>';

async function createHarness(params: HarnessParams = {}): Promise<Harness> {
  const vaultFiles = params.vaultFiles ?? {};
  const app = strictProxy<App>({
    isDarkMode: vi.fn().mockReturnValue(false),
    vault: strictProxy<App['vault']>({
      adapter: params.hasButton ? FileSystemAdapter.create__(String.raw`C:\Vault`).asOriginalType__() : strictProxy<App['vault']['adapter']>({}),
      getFileByPath: (path: string) => Object.hasOwn(vaultFiles, path) ? strictProxy<TFile>({ extension: path.split('.').at(-1) ?? '', path }) : null,
      getResourcePath: vi.fn().mockReturnValue('app://vault/file.html'),
      // A plain EventRef so the real Component.unload cleanup can call `ref.e?.offref(ref)`.
      on: vi.fn().mockReturnValue(castTo<EventRef>({})),
      readBinary: (file: TFile) => Promise.resolve(new TextEncoder().encode(vaultFiles[file.path] ?? params.html ?? DEFAULT_HTML).buffer)
    }),
    workspace: strictProxy<App['workspace']>({
      on: vi.fn().mockReturnValue(castTo<EventRef>({}))
    })
  });
  castTo<WindowWithApp>(window).app = app;

  const settings = new PluginSettings();
  settings.shouldShowOpenInExternalBrowserButton = params.hasButton ?? false;
  settings.shouldIsolateHtmlFiles = params.isIsolated ?? true;

  const containerEl = document.body.createDiv();
  if (params.alt !== undefined) {
    containerEl.setAttr('alt', params.alt);
  }

  const onFrameKey = vi.fn();
  const onFrameLoad = vi.fn();
  const component = new HtmlEmbedComponent({
    app,
    containerEl,
    file: strictProxy<TFile>({ basename: 'file', name: 'file.html', path: 'file.html' }),
    onFrameKey,
    onFrameLoad,
    pluginSettingsComponent: strictProxy<PluginSettingsComponent>({ settings }),
    subpath: params.subpath ?? ''
  });
  component.load();
  await component.loadFileAsync();

  const iframeEl = containerEl.querySelector('iframe');
  if (!iframeEl) {
    throw new Error('No iframe rendered');
  }
  const parsed = new DOMParser().parseFromString(iframeEl.srcdoc, 'text/html');
  return { component, containerEl, iframeEl, onFrameKey, onFrameLoad, parsed };
}

function postFromFrame(iframeEl: HTMLIFrameElement, data: unknown, source: null | Window = iframeEl.contentWindow): void {
  window.dispatchEvent(new MessageEvent('message', { data, source }));
}

afterEach(() => {
  document.body.empty();
  vi.restoreAllMocks();
});

describe('HtmlEmbedComponent isolated mode', () => {
  it('should sandbox the frame without allow-same-origin and inject the frame script', async () => {
    const { component, iframeEl, parsed } = await createHarness();

    const sandbox = iframeEl.getAttribute('sandbox') ?? '';
    expect(sandbox).toContain('allow-scripts');
    expect(sandbox).not.toContain('allow-same-origin');
    const scripts = [...parsed.querySelectorAll('script:not([src])')].map((el) => el.textContent);
    expect(scripts.some((text) => text.includes(SIZE_MESSAGE_CHANNEL))).toBe(true);

    component.unload();
  });

  it('should inline a vault stylesheet and refuse a note linked as one', async () => {
    const { component, parsed } = await createHarness({
      html: '<html><head><link rel="stylesheet" href="main.css"><link rel="stylesheet" href="note.md"></head><body></body></html>',
      vaultFiles: { 'main.css': 'h1 { color: red; }', 'note.md': 'secret' }
    });

    expect(parsed.querySelector('style[data-embed-html-inlined-from]')?.textContent).toBe('h1 { color: red; }');
    expect(parsed.querySelector('link')?.getAttribute('href')).toBe('note.md');
    expect(parsed.documentElement.outerHTML).not.toContain('secret');

    component.unload();
  });

  it('should not sandbox the frame when the setting is off', async () => {
    const { component, iframeEl, parsed } = await createHarness({ isIsolated: false });

    expect(iframeEl.hasAttribute('sandbox')).toBe(false);
    expect(parsed.querySelectorAll('script:not([src])')).toHaveLength(0);

    component.unload();
  });

  it('should apply mode=extract to the parsed document before framing it', async () => {
    const { component, parsed } = await createHarness({ subpath: '#keep&mode=extract' });

    expect(parsed.querySelector(':scope #keep')?.className).toMatch(/^extracted-/);
    expect([...parsed.querySelectorAll('style')].some((el) => el.textContent.includes('display:none'))).toBe(true);

    component.unload();
  });

  it('should leave the document alone for an extract id it does not hold, and pass a scroll id to the frame', async () => {
    const missing = await createHarness({ subpath: '#missing&mode=extract' });
    expect(missing.parsed.querySelector('[class^="extracted-"]')).toBeNull();
    missing.component.unload();

    const scroll = await createHarness({ subpath: '#keep' });
    const scripts = [...scroll.parsed.querySelectorAll('script:not([src])')].map((el) => el.textContent);
    expect(scripts.some((text) => text.includes('"scrollTargetId":"keep"'))).toBe(true);
    scroll.component.unload();
  });

  it('should size content-keyword axes from the frame\'s reports, and only from its own frame', async () => {
    const { component, containerEl, iframeEl } = await createHarness({ alt: 'width: max-content; height: fit-content' });
    const setCssProps = vi.spyOn(containerEl, 'setCssProps');

    postFromFrame(iframeEl, { channel: SIZE_MESSAGE_CHANNEL, height: 321, width: 456 });
    expect(setCssProps).toHaveBeenLastCalledWith({ height: '321px', width: '456px' });

    setCssProps.mockClear();
    postFromFrame(iframeEl, { channel: SIZE_MESSAGE_CHANNEL, height: 321, width: 456 });
    postFromFrame(iframeEl, { channel: SIZE_MESSAGE_CHANNEL, height: 999, width: 999 }, window);
    postFromFrame(iframeEl, { channel: 'other', height: 1, width: 1 });
    expect(setCssProps).not.toHaveBeenCalled();

    component.unload();
  });

  it.each([0.5, 1, 2])('should add the button space in layout pixels to a reported height at scale %s', async (scale) => {
    const { component, containerEl, iframeEl } = await createHarness({ alt: 'height: fit-content', hasButton: true });
    containerEl.style.borderTop = '2px solid';
    containerEl.style.paddingTop = '5px';
    vi.spyOn(containerEl, 'offsetHeight', 'get').mockReturnValue(400);
    vi.spyOn(containerEl, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ height: 400 * scale, y: 100 }));
    vi.spyOn(iframeEl, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ y: 100 + 37.4 * scale }));
    const setCssProps = vi.spyOn(containerEl, 'setCssProps');

    postFromFrame(iframeEl, { channel: SIZE_MESSAGE_CHANNEL, height: 321, width: 456 });
    // Of the 37.4 layout pixels above the frame, 7 are border and padding. Round the remaining 30.4 up.
    expect(setCssProps).toHaveBeenLastCalledWith({ height: '352px' });

    component.unload();
  });

  it('should keep the reported height finite when the embed has no layout box', async () => {
    const { component, containerEl, iframeEl } = await createHarness({ alt: 'height: fit-content', hasButton: true });
    const setCssProps = vi.spyOn(containerEl, 'setCssProps');

    postFromFrame(iframeEl, { channel: SIZE_MESSAGE_CHANNEL, height: 321, width: 456 });
    expect(setCssProps).toHaveBeenLastCalledWith({ height: '321px' });

    component.unload();
  });

  it('should ignore size reports for fixed axes', async () => {
    const { component, containerEl, iframeEl } = await createHarness({ alt: '300x200' });
    const setCssProps = vi.spyOn(containerEl, 'setCssProps');

    postFromFrame(iframeEl, { channel: SIZE_MESSAGE_CHANNEL, height: 10, width: 10 });
    expect(setCssProps).not.toHaveBeenCalled();

    component.unload();
  });

  it('should send the content-width keyword to the frame on load and when the size spec changes', async () => {
    const { component, containerEl, iframeEl } = await createHarness({ alt: 'width: max-content' });
    const contentWindow = iframeEl.contentWindow;
    if (!contentWindow) {
      throw new Error('No content window');
    }
    const postMessage = vi.spyOn(contentWindow, 'postMessage').mockImplementation(vi.fn());

    iframeEl.dispatchEvent(new Event('load'));
    expect(postMessage).toHaveBeenLastCalledWith({ channel: CONFIG_MESSAGE_CHANNEL, widthContentKeyword: 'max-content' }, '*');

    containerEl.setAttr('alt', '300');
    await vi.waitFor(() => {
      expect(postMessage).toHaveBeenLastCalledWith({ channel: CONFIG_MESSAGE_CHANNEL, widthContentKeyword: null }, '*');
    });

    component.unload();
  });

  it('should register the message listener once across reloads', async () => {
    const { component } = await createHarness();
    const addEventListener = vi.spyOn(window, 'addEventListener');

    await component.loadFileAsync();

    expect(addEventListener.mock.calls.filter(([type]) => type === 'message')).toHaveLength(0);

    component.unload();
  });

  it('should tell the host that an isolated frame loaded, without a document', async () => {
    const { component, iframeEl, onFrameLoad } = await createHarness();
    onFrameLoad.mockClear();

    iframeEl.dispatchEvent(new Event('load'));

    expect(onFrameLoad).toHaveBeenCalledExactlyOnceWith(null);

    component.unload();
  });

  it('should search through the frame and report only answers to the current search', async () => {
    const { component, iframeEl } = await createHarness();
    const contentWindow = iframeEl.contentWindow;
    if (!contentWindow) {
      throw new Error('No content window');
    }
    const postMessage = vi.spyOn(contentWindow, 'postMessage').mockImplementation(vi.fn());
    const onResult = vi.fn();

    component.find({ onResult: vi.fn(), preferredIndex: 0, query: 'old' });
    const session = component.find({ onResult, preferredIndex: 1, query: ' a.b ' });
    expect(postMessage).toHaveBeenLastCalledWith({
      action: { pattern: expect.stringMatching(/^a\\.b$/u) as string, preferredIndex: 1, type: 'find' },
      channel: FIND_MESSAGE_CHANNEL,
      searchId: 2
    }, '*');

    postFromFrame(iframeEl, { channel: FIND_RESULT_MESSAGE_CHANNEL, count: 9, currentIndex: 0, searchId: 1 });
    postFromFrame(iframeEl, { channel: FIND_RESULT_MESSAGE_CHANNEL, count: 9, currentIndex: 0, searchId: 2 }, window);
    expect(onResult).not.toHaveBeenCalled();
    postFromFrame(iframeEl, { channel: FIND_RESULT_MESSAGE_CHANNEL, count: 3, currentIndex: 1, searchId: 2 });
    expect(onResult).toHaveBeenCalledExactlyOnceWith({ count: 3, currentIndex: 1, searchId: 2 });

    session?.navigate(1);
    expect(postMessage).toHaveBeenLastCalledWith({ action: { direction: 1, type: 'navigate' }, channel: FIND_MESSAGE_CHANNEL, searchId: 2 }, '*');
    session?.clear();
    expect(postMessage).toHaveBeenLastCalledWith({ action: { type: 'clear' }, channel: FIND_MESSAGE_CHANNEL, searchId: 2 }, '*');
    postFromFrame(iframeEl, { channel: FIND_RESULT_MESSAGE_CHANNEL, count: 0, currentIndex: -1, searchId: 2 });
    expect(onResult).toHaveBeenCalledOnce();

    component.unload();
  });

  it('should pass on a key the frame reports only while the frame has the keyboard', async () => {
    const { component, iframeEl, onFrameKey } = await createHarness();
    const key = { channel: KEY_MESSAGE_CHANNEL, key: 'find', selectedText: 'x' };

    postFromFrame(iframeEl, key);
    expect(onFrameKey).not.toHaveBeenCalled();

    vi.spyOn(document, 'activeElement', 'get').mockReturnValue(iframeEl);
    postFromFrame(iframeEl, key);
    expect(onFrameKey).toHaveBeenCalledExactlyOnceWith({ key: 'find', selectedText: 'x' });

    component.unload();
  });

  it('should search the document itself when the frame is not isolated', async () => {
    const { component } = await createHarness({ isIsolated: false });
    const onResult = vi.fn();
    vi.spyOn(component, 'getFrameDocument').mockReturnValue(document.implementation.createHTMLDocument('frame'));

    expect(component.find({ onResult, preferredIndex: 0, query: 'no such text' })).not.toBeNull();
    expect(onResult).toHaveBeenCalledExactlyOnceWith({ count: 0, currentIndex: -1 });

    component.unload();
  });
});
