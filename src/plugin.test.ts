import type {
  App as AppOriginal,
  PluginManifest
} from 'obsidian';

import { PluginEditorExtensionRegistrar } from '@mnaoumov/obsidian-lib/editor-extension-registrar';
import { PluginExtensionsRegistrar } from '@mnaoumov/obsidian-lib/extensions-registrar';
import { PluginMarkdownPostProcessorRegistrar } from '@mnaoumov/obsidian-lib/markdown-post-processor-registrar';
import { PluginViewRegistrar } from '@mnaoumov/obsidian-lib/view-registrar';
import { strictProxy } from '@mnaoumov/typescript-test-toolkit/strict-proxy';
import { App } from 'obsidian-test-mocks/obsidian';
import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

interface ComponentModule {
  readonly Component: new () => object;
}

// `PluginDataHandler` and `PluginEventSourceImpl` are NOT stubbed: the base
// builds its own settings component out of them during `onload`, and that component really calls
// `pluginEventSource.on`, so a bare `vi.fn()` double makes the base throw before `onloadImpl` runs.
vi.mock('@mnaoumov/obsidian-lib/components/plugin-settings-tab-component', async () => {
  const { Component } = await vi.importActual<ComponentModule>('obsidian');
  return {
    // eslint-disable-next-line prefer-arrow-callback -- mock must be constructable with `new` and return a loadable Component.
    PluginSettingsTabComponent: vi.fn(function PluginSettingsTabComponentStub(): object {
      return new Component();
    })
  };
});

vi.mock('./settings/plugin-settings-component.ts', async () => {
  const { Component } = await vi.importActual<ComponentModule>('obsidian');
  return {
    // eslint-disable-next-line prefer-arrow-callback -- mock must be constructable with `new` and return a loadable Component.
    PluginSettingsComponent: vi.fn(function PluginSettingsComponentStub(): object {
      return new Component();
    })
  };
});

vi.mock('./settings/plugin-settings-tab.ts', () => ({
  PluginSettingsTab: vi.fn()
}));

vi.mock('./html-extensions.ts', () => ({
  HtmlExtensions: vi.fn()
}));

vi.mock('./embed/html-embed-registry-component.ts', async () => {
  const { Component } = await vi.importActual<ComponentModule>('obsidian');
  return {
    // eslint-disable-next-line prefer-arrow-callback -- mock must be constructable with `new` and return a loadable Component.
    HtmlEmbedRegistryComponent: vi.fn(function HtmlEmbedRegistryComponentStub(): object {
      return new Component();
    })
  };
});

vi.mock('./file-view/html-file-view-component.ts', async () => {
  const { Component } = await vi.importActual<ComponentModule>('obsidian');
  return {
    // eslint-disable-next-line prefer-arrow-callback -- mock must be constructable with `new` and return a loadable Component.
    HtmlFileViewComponent: vi.fn(function HtmlFileViewComponentStub(): object {
      return new Component();
    })
  };
});

vi.mock('./remote-embed/remote-html-embeds-component.ts', async () => {
  const { Component } = await vi.importActual<ComponentModule>('obsidian');
  return {
    // eslint-disable-next-line prefer-arrow-callback -- mock must be constructable with `new` and return a loadable Component.
    RemoteHtmlEmbedsComponent: vi.fn(function RemoteHtmlEmbedsComponentStub(): object {
      return new Component();
    })
  };
});

vi.mock('./file-view/open-in-new-tab-component.ts', async () => {
  const { Component } = await vi.importActual<ComponentModule>('obsidian');
  return {
    // eslint-disable-next-line prefer-arrow-callback -- mock must be constructable with `new` and return a loadable Component.
    OpenInNewTabComponent: vi.fn(function OpenInNewTabComponentStub(): object {
      return new Component();
    })
  };
});

// eslint-disable-next-line import-x/first, import-x/imports-first -- vi.mock must precede imports.
import { CommandHandlerComponent } from '@mnaoumov/obsidian-lib/command-handlers/command-handler-component';
// eslint-disable-next-line import-x/first, import-x/imports-first -- vi.mock must precede imports.
import { OpenBugReportCommandHandler } from '@mnaoumov/obsidian-lib/command-handlers/open-bug-report-command-handler';
// eslint-disable-next-line import-x/first, import-x/imports-first -- vi.mock must precede imports.
import { OpenDemoVaultCommandHandler } from '@mnaoumov/obsidian-lib/command-handlers/open-demo-vault-command-handler';
// eslint-disable-next-line import-x/first, import-x/imports-first -- vi.mock must precede imports.
import { PluginSettingsTabComponent } from '@mnaoumov/obsidian-lib/components/plugin-settings-tab-component';
// eslint-disable-next-line import-x/first, import-x/imports-first -- vi.mock must precede imports.
import { PluginDataHandler } from '@mnaoumov/obsidian-lib/data-handler';
// eslint-disable-next-line import-x/first, import-x/imports-first -- vi.mock must precede imports.
import { PluginEventSourceImpl } from '@mnaoumov/obsidian-lib/plugin/plugin-event-source';

// eslint-disable-next-line import-x/first, import-x/imports-first -- vi.mock must precede imports.
import { HtmlEmbedRegistryComponent } from './embed/html-embed-registry-component.ts';
// eslint-disable-next-line import-x/first, import-x/imports-first -- vi.mock must precede imports.
import { FindInHtmlFileCommandHandler } from './file-view/find-in-html-file-command-handler.ts';
// eslint-disable-next-line import-x/first, import-x/imports-first -- vi.mock must precede imports.
import { HtmlFileViewComponent } from './file-view/html-file-view-component.ts';
// eslint-disable-next-line import-x/first, import-x/imports-first -- vi.mock must precede imports.
import { OpenInNewTabComponent } from './file-view/open-in-new-tab-component.ts';
// eslint-disable-next-line import-x/first, import-x/imports-first -- vi.mock must precede imports.
import { ToggleSourceModeCommandHandler } from './file-view/toggle-source-mode-command-handler.ts';
// eslint-disable-next-line import-x/first, import-x/imports-first -- vi.mock must precede imports.
import { HtmlExtensions } from './html-extensions.ts';
// eslint-disable-next-line import-x/first, import-x/imports-first -- vi.mock must precede imports.
import { Plugin } from './plugin.ts';
// eslint-disable-next-line import-x/first, import-x/imports-first -- vi.mock must precede imports.
import { RemoteHtmlEmbedsComponent } from './remote-embed/remote-html-embeds-component.ts';
// eslint-disable-next-line import-x/first, import-x/imports-first -- vi.mock must precede imports.
import { PluginSettingsComponent } from './settings/plugin-settings-component.ts';
// eslint-disable-next-line import-x/first, import-x/imports-first -- vi.mock must precede imports.
import { PluginSettingsTab } from './settings/plugin-settings-tab.ts';

const manifest = strictProxy<PluginManifest>({
  // eslint-disable-next-line unicorn/name-replacements -- `dir` is Obsidian's `PluginManifest` field name.
  dir: '.obsidian/plugins/embed-html',
  id: 'embed-html',
  name: 'Embed HTML',
  version: '2.2.0'
});

let app: AppOriginal;

describe('Plugin', () => {
  it('should construct the settings component with a data handler and event source', async () => {
    await createLoadedPlugin();

    expect(vi.mocked(PluginSettingsComponent)).toHaveBeenCalledOnce();
    const params = vi.mocked(PluginSettingsComponent).mock.calls[0]?.[0];
    expect(params?.dataHandler).toBeInstanceOf(PluginDataHandler);
    expect(params?.pluginEventSource).toBeInstanceOf(PluginEventSourceImpl);
  });

  it('should register the settings tab wired to the plugin and settings component', async () => {
    const plugin = await createLoadedPlugin();

    const settingsComponent: unknown = vi.mocked(PluginSettingsComponent).mock.results[0]?.value;
    const tabParams = vi.mocked(PluginSettingsTab).mock.calls[0]?.[0];
    expect(tabParams?.plugin).toBe(plugin);
    expect(tabParams?.pluginSettingsComponent).toBe(settingsComponent);

    const tabComponentParams = vi.mocked(PluginSettingsTabComponent).mock.calls[0]?.[0];
    expect(tabComponentParams?.plugin).toBe(plugin);
    expect(tabComponentParams?.pluginSettingsTab).toBe(vi.mocked(PluginSettingsTab).mock.results[0]?.value);
  });

  it('should register the embed registry with the app, extensions, and settings component', async () => {
    await createLoadedPlugin();

    const settingsComponent: unknown = vi.mocked(PluginSettingsComponent).mock.results[0]?.value;
    const htmlExtensions: unknown = vi.mocked(HtmlExtensions).mock.results[0]?.value;

    const embedParams = vi.mocked(HtmlEmbedRegistryComponent).mock.calls[0]?.[0];
    expect(embedParams?.app).toBe(app);
    expect(embedParams?.pluginSettingsComponent).toBe(settingsComponent);
    expect(embedParams?.htmlExtensions).toBe(htmlExtensions);
  });

  it('should register the remote embeds with the app, extensions, settings component, and registrars', async () => {
    await createLoadedPlugin();

    const settingsComponent: unknown = vi.mocked(PluginSettingsComponent).mock.results[0]?.value;
    const htmlExtensions: unknown = vi.mocked(HtmlExtensions).mock.results[0]?.value;

    const remoteParams = vi.mocked(RemoteHtmlEmbedsComponent).mock.calls[0]?.[0];
    expect(remoteParams?.app).toBe(app);
    expect(remoteParams?.htmlExtensions).toBe(htmlExtensions);
    expect(remoteParams?.pluginSettingsComponent).toBe(settingsComponent);
    expect(remoteParams?.editorExtensionRegistrar).toBeInstanceOf(PluginEditorExtensionRegistrar);
    expect(remoteParams?.markdownPostProcessorRegistrar).toBeInstanceOf(PluginMarkdownPostProcessorRegistrar);
  });

  it('should register the file view with the extensions, settings component, and registrars', async () => {
    await createLoadedPlugin();

    const settingsComponent: unknown = vi.mocked(PluginSettingsComponent).mock.results[0]?.value;
    const htmlExtensions: unknown = vi.mocked(HtmlExtensions).mock.results[0]?.value;

    const fileViewParams = vi.mocked(HtmlFileViewComponent).mock.calls[0]?.[0];
    expect(fileViewParams?.pluginSettingsComponent).toBe(settingsComponent);
    expect(fileViewParams?.htmlExtensions).toBe(htmlExtensions);
    expect(fileViewParams?.extensionsRegistrar).toBeInstanceOf(PluginExtensionsRegistrar);
    expect(fileViewParams?.viewRegistrar).toBeInstanceOf(PluginViewRegistrar);
  });

  it('should register the open-in-new-tab component with the app, extensions, and settings component', async () => {
    await createLoadedPlugin();

    const settingsComponent: unknown = vi.mocked(PluginSettingsComponent).mock.results[0]?.value;
    const htmlExtensions: unknown = vi.mocked(HtmlExtensions).mock.results[0]?.value;

    const openInNewTabParams = vi.mocked(OpenInNewTabComponent).mock.calls[0]?.[0];
    expect(openInNewTabParams?.app).toBe(app);
    expect(openInNewTabParams?.htmlExtensions).toBe(htmlExtensions);
    expect(openInNewTabParams?.pluginSettingsComponent).toBe(settingsComponent);
  });

  it('should register the find, report bug, open demo vault and toggle source view command handlers', async () => {
    const registerCommandHandlersSpy = vi.spyOn(CommandHandlerComponent.prototype, 'registerCommandHandlers');

    await createLoadedPlugin();

    // The handlers are built lazily by a factory, so build them here.
    const pluginCommandHandlers = registerCommandHandlersSpy.mock.calls
      .map(([commandHandlerFactory]) => commandHandlerFactory())
      .find((commandHandlers) => commandHandlers.some((commandHandler) => commandHandler instanceof OpenDemoVaultCommandHandler));
    expect(pluginCommandHandlers).toStrictEqual([
      expect.any(FindInHtmlFileCommandHandler),
      expect.any(OpenBugReportCommandHandler),
      expect.any(OpenDemoVaultCommandHandler),
      expect.any(ToggleSourceModeCommandHandler)
    ]);
  });

  it('should expose the settings component', async () => {
    const plugin = await createLoadedPlugin();

    expect(plugin.pluginSettingsComponent).toBe(vi.mocked(PluginSettingsComponent).mock.results[0]?.value);
  });
});

beforeEach(() => {
  vi.clearAllMocks();

  const appMock = App.createConfigured__();
  appMock.workspace.onLayoutReady = vi.fn((callback: () => void) => {
    callback();
  });
  app = appMock.asOriginalType__();
});

async function createLoadedPlugin(): Promise<Plugin> {
  const plugin = new Plugin(app, manifest);
  // PluginBase.onload is async; driving the real async load path (as the `@mnaoumov/obsidian-lib` reference
  // test does) runs every universal component plus onloadImpl.
  await plugin.onload();
  return plugin;
}
