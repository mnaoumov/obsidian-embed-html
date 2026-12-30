import type { TranslationNode } from '@mnaoumov/obsidian-lib/i18n/t-fragment';
import type {
  SettingDefinitionItem,
  SettingDefinitionRender
} from 'obsidian';

import { appendCodeBlock } from '@mnaoumov/obsidian-lib/html-element';
import { t } from '@mnaoumov/obsidian-lib/i18n/i18n';
import { tFragment } from '@mnaoumov/obsidian-lib/i18n/t-fragment';
import { PluginSettingsTabBase } from '@mnaoumov/obsidian-lib/plugin/plugin-settings-tab';

import type { PluginSettings } from './plugin-settings.ts';

interface PluginSettingsTabSizeSettingExParams {
  readonly description: DocumentFragment | string;
  readonly name: string;
  readonly propertyName: SizeSettingKey;
}

type SizeSettingKey = StringValuedKeys[keyof PluginSettings];

type StringValuedKeys = {
  [Key in keyof PluginSettings]: PluginSettings[Key] extends string ? Key : never;
};

export class PluginSettingsTab extends PluginSettingsTabBase<PluginSettings> {
  protected override getSettingDefinitionItems(): SettingDefinitionItem[] {
    return [
      this.settingGroupEx({
        heading: t(($) => $.settings.headings.width),
        items: [
          this.sizeSettingEx({
            description: tFragment(($) => $.settings.defaultWidth.description, createSizeNodes('100%')),
            name: t(($) => $.settings.defaultWidth.name),
            propertyName: 'defaultWidth'
          }),
          this.sizeSettingEx({
            description: t(($) => $.settings.defaultMinWidth.description),
            name: t(($) => $.settings.defaultMinWidth.name),
            propertyName: 'defaultMinWidth'
          }),
          this.sizeSettingEx({
            description: t(($) => $.settings.defaultMaxWidth.description),
            name: t(($) => $.settings.defaultMaxWidth.name),
            propertyName: 'defaultMaxWidth'
          })
        ]
      }),
      this.settingGroupEx({
        heading: t(($) => $.settings.headings.height),
        items: [
          this.sizeSettingEx({
            description: tFragment(($) => $.settings.defaultHeight.description, createSizeNodes('400px')),
            name: t(($) => $.settings.defaultHeight.name),
            propertyName: 'defaultHeight'
          }),
          this.sizeSettingEx({
            description: t(($) => $.settings.defaultMinHeight.description),
            name: t(($) => $.settings.defaultMinHeight.name),
            propertyName: 'defaultMinHeight'
          }),
          this.sizeSettingEx({
            description: t(($) => $.settings.defaultMaxHeight.description),
            name: t(($) => $.settings.defaultMaxHeight.name),
            propertyName: 'defaultMaxHeight'
          })
        ]
      }),
      this.settingGroupEx({
        heading: t(($) => $.settings.headings.appearance),
        items: [
          this.sizeSettingEx({
            description: tFragment(($) => $.settings.border.description, { example: codeNode('1px solid var(--background-modifier-border)'), property: codeNode('border') }),
            name: t(($) => $.settings.border.name),
            propertyName: 'border'
          }),
          this.sizeSettingEx({
            description: tFragment(($) => $.settings.borderRadius.description, { example: codeNode('8px'), property: codeNode('border-radius') }),
            name: t(($) => $.settings.borderRadius.name),
            propertyName: 'borderRadius'
          }),
          this.sizeSettingEx({
            description: tFragment(($) => $.settings.background.description, { example: codeNode('var(--background-primary)'), property: codeNode('background') }),
            name: t(($) => $.settings.background.name),
            propertyName: 'background'
          })
        ]
      }),
      this.settingGroupEx({
        heading: t(($) => $.settings.headings.behavior),
        items: [
          this.settingEx({
            desc: t(($) => $.settings.openInNewTab.description),
            name: t(($) => $.settings.openInNewTab.name),
            render: (setting) => {
              setting.addToggle((toggle) => {
                this.bind({ propertyName: 'shouldOpenInNewTab', valueComponent: toggle });
              });
            }
          }),
          this.settingEx({
            desc: t(($) => $.settings.showOpenInExternalBrowserButton.description),
            name: t(($) => $.settings.showOpenInExternalBrowserButton.name),
            render: (setting) => {
              setting.addToggle((toggle) => {
                this.bind({ propertyName: 'shouldShowOpenInExternalBrowserButton', valueComponent: toggle });
              });
            }
          }),
          this.settingEx({
            desc: tFragment(($) => $.settings.isolateHtmlFiles.description, {
              cssExtension: codeNode('.css'),
              extractMode: codeNode('mode=extract')
            }),
            name: t(($) => $.settings.isolateHtmlFiles.name),
            render: (setting) => {
              setting.addToggle((toggle) => {
                this.bind({ propertyName: 'shouldIsolateHtmlFiles', valueComponent: toggle });
              });
            }
          })
        ]
      })
    ];
  }

  private sizeSettingEx(params: PluginSettingsTabSizeSettingExParams): SettingDefinitionRender {
    const { description, name, propertyName } = params;
    return this.settingEx({
      desc: description,
      name,
      render: (setting) => {
        setting.addText((text) => {
          this.bind({ propertyName, valueComponent: text });
        });
      }
    });
  }
}

/**
 * A placeholder of a translated sentence that renders as a code span.
 *
 * @param code - The code text.
 * @returns The placeholder's builder.
 */
function codeNode(code: string): TranslationNode {
  return (parent) => {
    appendCodeBlock(parent, code);
  };
}

/**
 * The code spans in the description of a default size.
 *
 * @param example - A CSS length to give as the example.
 * @returns The builders, by placeholder.
 */
function createSizeNodes(example: string): Record<string, TranslationNode> {
  return {
    example: codeNode(example),
    fitContent: codeNode('fit-content'),
    maxContent: codeNode('max-content'),
    minContent: codeNode('min-content')
  };
}
