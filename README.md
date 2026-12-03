# Embed HTML

[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-ffdd00?logo=buy-me-a-coffee&logoColor=black)](https://www.buymeacoffee.com/mnaoumov) [![GitHub release](https://img.shields.io/github/v/release/mnaoumov/obsidian-embed-html)](https://github.com/mnaoumov/obsidian-embed-html/releases) [![Obsidian downloads](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fobsidianmd%2Fobsidian-releases%2Fmaster%2Fcommunity-plugin-stats.json&query=%24%5B%27embed-html%27%5D.downloads&label=Obsidian%20downloads)](https://community.obsidian.md/plugins/embed-html) [![Minimum Obsidian version](https://img.shields.io/github/manifest-json/minAppVersion/mnaoumov/obsidian-embed-html?label=Obsidian)](https://github.com/mnaoumov/obsidian-embed-html/blob/main/manifest.json) [![Coverage: 100%](https://img.shields.io/badge/coverage-100%25-brightgreen)](https://github.com/mnaoumov/obsidian-embed-html)

[Obsidian](https://obsidian.md/) embeds notes, images and PDFs, but an `.html` file in your vault is just a file you can open — you cannot show it inside a note. So a report, a chart exported from another tool, or a page you built yourself has to live outside your notes, or be flattened into a screenshot.

This plugin embeds HTML files directly in a note, with the same `![[file.html]]` syntax you already use, sized how you want, styled to match your theme, and able to run its own JavaScript.

<!-- markdownlint-disable MD033 -->

<a href="https://github.com/mnaoumov/obsidian-embed-html/blob/HEAD/images/screenshots/screenshot-desktop-1.png"><img src="images/screenshots/screenshot-desktop-1.png" alt="Without the plugin: an HTML file you cannot show" width="600"></a>

<details>
<summary>More screenshots</summary>

<div>
<a href="https://github.com/mnaoumov/obsidian-embed-html/blob/HEAD/images/screenshots/screenshot-desktop-2.png"><img src="images/screenshots/screenshot-desktop-2.png" alt="Embed an HTML file with the syntax you already use" width="600"></a>
<a href="https://github.com/mnaoumov/obsidian-embed-html/blob/HEAD/images/screenshots/screenshot-desktop-3.png"><img src="images/screenshots/screenshot-desktop-3.png" alt="Give it exactly the room you want" width="600"></a>
<a href="https://github.com/mnaoumov/obsidian-embed-html/blob/HEAD/images/screenshots/screenshot-desktop-4.png"><img src="images/screenshots/screenshot-desktop-4.png" alt="Or embed just one element out of the page" width="600"></a>
<a href="https://github.com/mnaoumov/obsidian-embed-html/blob/HEAD/images/screenshots/screenshot-desktop-5.png"><img src="images/screenshots/screenshot-desktop-5.png" alt="The page runs its own JavaScript" width="600"></a>
<a href="https://github.com/mnaoumov/obsidian-embed-html/blob/HEAD/images/screenshots/screenshot-mobile-1.png"><img src="images/screenshots/screenshot-mobile-1.png" alt="Without the plugin: an HTML file you cannot show" width="270"></a>
<a href="https://github.com/mnaoumov/obsidian-embed-html/blob/HEAD/images/screenshots/screenshot-mobile-2.png"><img src="images/screenshots/screenshot-mobile-2.png" alt="Embed an HTML file with the syntax you already use" width="270"></a>
<a href="https://github.com/mnaoumov/obsidian-embed-html/blob/HEAD/images/screenshots/screenshot-mobile-3.png"><img src="images/screenshots/screenshot-mobile-3.png" alt="Give it exactly the room you want" width="270"></a>
<a href="https://github.com/mnaoumov/obsidian-embed-html/blob/HEAD/images/screenshots/screenshot-mobile-4.png"><img src="images/screenshots/screenshot-mobile-4.png" alt="Or embed just one element out of the page" width="270"></a>
<a href="https://github.com/mnaoumov/obsidian-embed-html/blob/HEAD/images/screenshots/screenshot-mobile-5.png"><img src="images/screenshots/screenshot-mobile-5.png" alt="The page runs its own JavaScript" width="270"></a>
</div>

</details>

<!-- markdownlint-enable MD033 -->

## Demo vault

**The documentation is an interactive demo vault.** Every feature has a note that explains what it does and why you would want it, with real HTML files already in place to embed.

**[Start reading here](<./demo-vault/00 Start.md>)** — it is plain markdown, so it works on `GitHub` with nothing installed.

A copy of the vault ships with every release. You can access it via any of the following:

1. Running the `Embed HTML: Open demo vault` command, on desktop. The command is not available on mobile, so use the next option there.
2. Downloading `embed-html-demo-vault.zip` from the [Releases](https://github.com/mnaoumov/obsidian-embed-html/releases). It unzips into a single `embed-html-demo-vault-<version>` folder.
3. Browsing its source in [`demo-vault/`](./demo-vault/README.md) in this repository.

## What it does

- **Embed an HTML file in a note**, with `htm`, `html`, `shtml`, `xht` and `xhtml` all supported. [01 Basic Embed](<./demo-vault/01 Basic Embed.md>) · [07 File Extensions](<./demo-vault/07 File Extensions.md>)
- **Embed a page from the web or your local network** by its address, with `![caption](https://host/page.html)` or `![[https://host/page.html]]` — shown as an isolated page that keeps its own styles and scripts. [14 Remote HTML Pages](<./demo-vault/14 Remote HTML Pages.md>)
- **Size it** — a width, a height, both, auto-fit to the content, or full control with CSS declarations, with defaults in the settings. [02 Custom Size](<./demo-vault/02 Custom Size.md>)
- **Show only part of a page** — scroll to an element by id, or extract just that element. [03 Scroll to Element](<./demo-vault/03 Scroll to Element.md>) · [04 Extract Element](<./demo-vault/04 Extract Element.md>)
- **It stays a real page** — its JavaScript runs, its links work, and its stylesheets, scripts, images and fonts load. [05 JavaScript](<./demo-vault/05 JavaScript.md>) · [06 Links](<./demo-vault/06 Links.md>) · [13 External Stylesheets and Assets](<./demo-vault/13 External Stylesheets and Assets.md>)
- **It fits your vault** — follows your theme's color scheme, takes a border and background, and can open in its own tab or in your external browser. [09 Appearance](<./demo-vault/09 Appearance.md>) · [08 Direct View](<./demo-vault/08 Direct View.md>) · [11 Open in External Browser](<./demo-vault/11 Open in External Browser.md>)
- **Find text in an open HTML file** — `Ctrl+F` (`Cmd+F` on macOS), the search button in the view header, or the `Embed HTML: Find in HTML file` command opens a find bar over the page. It highlights every match, counts them and jumps between them with Enter, Shift+Enter and the arrow buttons. Find does not work while the source is shown. [08 Direct View](<./demo-vault/08 Direct View.md>)
- **Read the page's source** — an open HTML file switches between the rendered page and its syntax-highlighted source, from the header button or the `Embed HTML: Toggle source view` command. The file is only read, never changed. [08 Direct View](<./demo-vault/08 Direct View.md>)
- **It stays up to date** — when the HTML file, or a vault stylesheet it links, changes on disk (regenerated by a script or a tool, say), the embed and the open file view re-render on their own and keep their scroll position. An isolated frame re-renders but starts again from the top.
- **Isolate files you do not trust** — an opt-in setting runs vault HTML in a sandboxed frame that cannot reach Obsidian, your vault or your computer. Scripts still run, and the images, fonts, scripts and stylesheets the file names in the vault still load. Vault video and audio do not. [15 Isolation](<./demo-vault/15 Isolation.md>)
- **Paths work how you expect** — relative to the note or from the vault root. [10 Relative and Full Path](<./demo-vault/10 Relative and Full Path.md>)
- **Table headers stay put** while you scroll a long table. [12 Sticky Table Headers](<./demo-vault/12 Sticky Table Headers.md>)

## See also

[My other Obsidian resources](https://mnaoumov.dev/obsidian/)

| Plugin | Features | How `Embed HTML` differs |
| --- | --- | --- |
| [`Any Viewer`](https://community.obsidian.md/plugins/any-viewer) | Office, CSV and HTML file embeds; file cards; source mode; in-tab search | Overlaps on HTML-file embeds; also web pages; per-embed CSS sizing |
| [`Artifact Embed`](https://community.obsidian.md/plugins/artifact-embed) | File, URL or inline HTML cards; reload/copy; theme styling; height only | Overlaps on file/URL content; native embed syntax; width and height |
| [`BetterHTMLReader`](https://community.obsidian.md/plugins/better-html-reader) | HTML tabs with live refresh; inline HTML code blocks; isolated sandbox | Different placement: embeds HTML files and web pages, not inline markup |
| [`Custom Frames`](https://community.obsidian.md/plugins/obsidian-custom-frames) | Web-app panes; presets and custom styling; configured-frame blocks | Overlaps on web content; also embeds vault HTML files |
| [`HTML Embed`](https://github.com/the-pieza/obsidian-html-embed) | Unlisted; vault HTML with scripts; sized `html-embed` blocks | Overlaps on file embeds; native syntax and web pages too |
| [`HTML Embed Anywhere`](https://github.com/k-u-knt/obsidian-html-embed-anywhere) | Unlisted; file/URL `html-embed` blocks; canvas cards; Plotly fitting | Overlaps on file/URL content; native embed syntax |
| [`HTML Page Preview`](https://community.obsidian.md/plugins/html-page-preview) | Reading-view HTML embeds; global 16:9 or infinite height | Broader rendering: per-embed sizes; Live Preview too |
| [`HTML Prototype Viewer`](https://community.obsidian.md/plugins/html-prototype-viewer) | HTML tabs; device-width presets; live reload; `html-preview` blocks | Alternative syntax: native embeds; file and web-page content |
| [`HTML Reader`](https://community.obsidian.md/plugins/obsidian-html-plugin) | HTML/MHTML tabs; five trust modes; search and zoom; no note embeds | Different placement: embeds content inside notes |
| [`HTML V Editor`](https://community.obsidian.md/plugins/html-v-editor) | HTML-file embeds and inline blocks; visual HTML editing; desktop-only | Overlaps on embeds; mobile support; never writes the HTML file |
| [`HTML Viewer Plus`](https://community.obsidian.md/plugins/html-viewer-plus) | Sized HTML-file embeds; element selection; zoom/search; MHTML viewer | Overlaps on file embeds; also embeds web pages |
| [`HTML Widget Embed`](https://community.obsidian.md/plugins/html-widget-embed) | `![[file.html]]` and `html-embed` blocks; auto height; isolated sandbox; desktop-only | Overlaps on file embeds; Live Preview, web pages, mobile support |
| [`Local HTML Embed`](https://community.obsidian.md/plugins/local-html-embed) | `html-embed` blocks; vault files or note-matched files; desktop-only | Alternative syntax: native embeds; mobile support |
| [`Local Web Page Viewer`](https://community.obsidian.md/plugins/local-web-page-viewer) | HTML tabs; inlined stylesheets; zoom, bookmarks, scroll memory; desktop/mobile | Different placement: embeds content inside notes |
| [`Style HTML Viewer`](https://community.obsidian.md/plugins/style-html-viewer) | HTML tabs and resizable `html-viewer` blocks; per-file script consent; diagnostics | Alternative syntax: native embeds; explicit per-embed dimensions |
| [`ZJ HTML Studio`](https://community.obsidian.md/plugins/zj-html-studio) | Sized HTML-file embeds; local server; trust modes; live reload; desktop-only | Overlaps on file embeds; also web pages; mobile support |

Last searched for similar plugins on 2026-11-27.

## Installation

The plugin is available in [the official Community Plugins repository](https://community.obsidian.md/plugins/embed-html).

### Beta versions

To install the latest beta release of this plugin (regardless if it is available in [the official Community Plugins repository](https://community.obsidian.md) or not), follow these steps:

1. Ensure you have the [BRAT plugin](https://community.obsidian.md/plugins/obsidian42-brat) installed and enabled.
2. Click [Install via BRAT](https://intradeus.github.io/http-protocol-redirector?r=obsidian://brat?plugin=https://github.com/mnaoumov/obsidian-embed-html).
3. An Obsidian pop-up window should appear. In the window, click the `Add plugin` button once and wait a few seconds for the plugin to install.

## Debugging

By default, debug messages for this plugin (id: `embed-html`) are hidden.

If you need to enable them, refer to the [documentation](https://mnaoumov.dev/obsidian-lib/guides/debugging/).

## Changelog

All notable changes to this project will be documented in the [CHANGELOG](./CHANGELOG.md).

## Contributing

Contributions are welcome — see [CONTRIBUTING](./CONTRIBUTING.md) to get set up.

## Support

<!-- markdownlint-disable MD033 -->

<a href="https://www.buymeacoffee.com/mnaoumov" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="60" width="217"></a>

<!-- markdownlint-enable MD033 -->

### Filing an issue (for AI agents and humans)

Open issues through the [issue forms](https://github.com/mnaoumov/obsidian-embed-html/issues/new/choose), not as blank issues.

To report a bug from inside Obsidian, run the `Embed HTML: Report a bug` command. It opens the bug form with the plugin version, the Obsidian version and your operating system already filled in.

Filing from the CLI or the API (`gh issue create --body`, or an AI agent filing for you) skips the form, and `gh issue create --template` cannot load an issue form. In that case, open the matching form in [`.github/ISSUE_TEMPLATE/`](https://github.com/mnaoumov/obsidian-embed-html/tree/HEAD/.github/ISSUE_TEMPLATE), copy every field as a `### <label>` heading in the form's order, and fill in each one. Always state the plugin version, the Obsidian version and your operating system.

## License

© [Michael Naumov](https://github.com/mnaoumov/)
