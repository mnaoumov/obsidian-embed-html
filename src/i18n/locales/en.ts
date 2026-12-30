/**
 * @file
 *
 * The English strings of the plugin's interface: the default language, and the one every other locale is typed after.
 */

/**
 * The English translations. Each value is a whole sentence or label, and a `{{placeholder}}` in it stands for a code
 * span, so a translation can put it where its language needs it.
 */
export const en = {
  commands: {
    findInHtmlFile: 'Find in HTML file',
    toggleSourceView: 'Toggle source view'
  },
  findBar: {
    close: 'Close',
    findInPage: 'Find in page',
    nextMatch: 'Next match',
    notAvailableInSourceView: 'Not available in source view',
    previousMatch: 'Previous match'
  },
  htmlFileView: {
    showRenderedPage: 'Show rendered page',
    showSource: 'Show source'
  },
  openInExternalBrowser: 'Open in external browser',
  settings: {
    background: {
      description: 'Optional background for the embed box, applied behind the HTML content. Accepts any CSS {{property}} value (e.g. {{example}}). Leave empty for none.',
      name: 'Background'
    },
    border: {
      description: 'Optional border drawn around the embed. Accepts any CSS {{property}} shorthand (e.g. {{example}}). Leave empty for none.',
      name: 'Border'
    },
    borderRadius: {
      description: 'Optional corner rounding for the embed. Accepts any CSS {{property}} value (e.g. {{example}}); a bare number is treated as pixels. Leave empty for square corners.',
      name: 'Border radius'
    },
    defaultHeight: {
      description: 'The default height of the embedded HTML file, if not specified. Accepts any CSS length (e.g. {{example}}) or a content keyword ({{maxContent}}, {{minContent}}, {{fitContent}}) to fit the embed to its content.',
      name: 'Default height'
    },
    defaultMaxHeight: {
      description: 'Optional upper bound for the embed height, if not specified per embed. Leave empty for none.',
      name: 'Default max height'
    },
    defaultMaxWidth: {
      description: 'Optional upper bound for the embed width, if not specified per embed. Leave empty for none.',
      name: 'Default max width'
    },
    defaultMinHeight: {
      description: 'Optional lower bound for the embed height, if not specified per embed. Leave empty for none.',
      name: 'Default min height'
    },
    defaultMinWidth: {
      description: 'Optional lower bound for the embed width, if not specified per embed. Leave empty for none.',
      name: 'Default min width'
    },
    defaultWidth: {
      description: 'The default width of the embedded HTML file, if not specified. Accepts any CSS length (e.g. {{example}}) or a content keyword ({{maxContent}}, {{minContent}}, {{fitContent}}) to fit the embed to its content.',
      name: 'Default width'
    },
    headings: {
      appearance: 'Appearance',
      behavior: 'Behavior',
      height: 'Height',
      width: 'Width'
    },
    isolateHtmlFiles: {
      description: 'When enabled, vault HTML files run in a sandboxed frame that cannot reach Obsidian, your vault or, on desktop, your computer. Use it for HTML files you do not fully trust. Scripts still run, and the images, fonts, scripts and stylesheets the file names in the vault still load, so the file can read those. A stylesheet must be a {{cssExtension}} file in the vault, or come from a server that lets any site read it. Vault video, audio and files over 10 MB do not load, nor does anything from the vault that a script adds after the page has loaded, and {{extractMode}} only finds elements present in the file itself. Changes apply to embeds rendered after the switch.',
      name: 'Isolate HTML files'
    },
    openInNewTab: {
      description: 'When enabled, opening an HTML file puts it in a new tab instead of replacing the current one.',
      name: 'Open in new tab'
    },
    showOpenInExternalBrowserButton: {
      description: 'When enabled, renders a button to open the HTML file in the system\'s default browser. This is only available on desktop platforms.',
      name: 'Show "Open in external browser" button (Desktop only)'
    }
  }
} as const;
