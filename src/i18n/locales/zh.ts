/**
 * @file
 *
 * The Simplified Chinese strings of the plugin's interface.
 */

import type { Locale } from '../locale.ts';

import { zhObsidianLib } from './zh-obsidian-lib.ts';

/**
 * The Simplified Chinese translations.
 */
export const zh: Locale = {
  commands: {
    findInHtmlFile: '在 HTML 文件中查找',
    toggleSourceView: '切换源代码视图'
  },
  findBar: {
    close: '关闭',
    findInPage: '在页面中查找',
    nextMatch: '下一个匹配项',
    notAvailableInSourceView: '源代码视图中不可用',
    previousMatch: '上一个匹配项'
  },
  htmlFileView: {
    showRenderedPage: '显示渲染后的页面',
    showSource: '显示源代码'
  },
  obsidianLib: zhObsidianLib,
  openInExternalBrowser: '在外部浏览器中打开',
  settings: {
    background: {
      description: '可选，嵌入框的背景，显示在 HTML 内容后面。可填写任意 CSS {{property}} 值（例如 {{example}}）。留空表示无背景。',
      name: '背景'
    },
    border: {
      description: '可选，嵌入框四周的边框。可填写任意 CSS {{property}} 简写值（例如 {{example}}）。留空表示无边框。',
      name: '边框'
    },
    borderRadius: {
      description: '可选，嵌入框的圆角。可填写任意 CSS {{property}} 值（例如 {{example}}）；只写数字时按像素处理。留空表示直角。',
      name: '圆角半径'
    },
    defaultHeight: {
      description: '未单独指定时，嵌入的 HTML 文件的默认高度。可填写任意 CSS 长度（例如 {{example}}），或使用内容关键字（{{maxContent}}、{{minContent}}、{{fitContent}}）让嵌入框适应其内容。',
      name: '默认高度'
    },
    defaultMaxHeight: {
      description: '可选，未单独指定时嵌入框高度的上限。留空表示不限制。',
      name: '默认最大高度'
    },
    defaultMaxWidth: {
      description: '可选，未单独指定时嵌入框宽度的上限。留空表示不限制。',
      name: '默认最大宽度'
    },
    defaultMinHeight: {
      description: '可选，未单独指定时嵌入框高度的下限。留空表示不限制。',
      name: '默认最小高度'
    },
    defaultMinWidth: {
      description: '可选，未单独指定时嵌入框宽度的下限。留空表示不限制。',
      name: '默认最小宽度'
    },
    defaultWidth: {
      description: '未单独指定时，嵌入的 HTML 文件的默认宽度。可填写任意 CSS 长度（例如 {{example}}），或使用内容关键字（{{maxContent}}、{{minContent}}、{{fitContent}}）让嵌入框适应其内容。',
      name: '默认宽度'
    },
    headings: {
      appearance: '外观',
      behavior: '行为',
      height: '高度',
      width: '宽度'
    },
    isolateHtmlFiles: {
      description: '启用后，仓库中的 HTML 文件会在沙盒框架中运行，无法访问 Obsidian、你的仓库，在桌面端也无法访问你的电脑。请对不完全信任的 HTML 文件使用此选项。脚本仍会运行，文件中引用的仓库内图片、字体、脚本和样式表仍会加载，因此该文件可以读取它们。样式表必须是仓库中的 {{cssExtension}} 文件，或来自允许任何网站读取它的服务器。仓库中的视频、音频和超过 10 MB 的文件不会加载，页面加载完成后由脚本添加的仓库内内容也不会加载，并且 {{extractMode}} 只能找到文件本身包含的元素。更改只对切换之后渲染的嵌入生效。',
      name: '隔离 HTML 文件'
    },
    openInNewTab: {
      description: '启用后，打开 HTML 文件时会使用新标签页，而不是替换当前标签页。',
      name: '在新标签页中打开'
    },
    showOpenInExternalBrowserButton: {
      description: '启用后，会显示一个按钮，用于在系统默认浏览器中打开 HTML 文件。仅在桌面端可用。',
      name: '显示「在外部浏览器中打开」按钮（仅桌面端）'
    }
  }
};
