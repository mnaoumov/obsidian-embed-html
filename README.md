# Embed HTML

[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-ffdd00?logo=buy-me-a-coffee&logoColor=black)](https://www.buymeacoffee.com/mnaoumov) [![GitHub release](https://img.shields.io/github/v/release/mnaoumov/obsidian-embed-html)](https://github.com/mnaoumov/obsidian-embed-html/releases) [![Obsidian downloads](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fobsidianmd%2Fobsidian-releases%2Fmaster%2Fcommunity-plugin-stats.json&query=%24%5B%27embed-html%27%5D.downloads&label=Obsidian%20downloads)](https://community.obsidian.md/plugins/embed-html) [![Minimum Obsidian version](https://img.shields.io/github/manifest-json/minAppVersion/mnaoumov/obsidian-embed-html?label=Obsidian)](https://github.com/mnaoumov/obsidian-embed-html/blob/main/manifest.json) [![Coverage: 100%](https://img.shields.io/badge/coverage-100%25-brightgreen)](https://github.com/mnaoumov/obsidian-embed-html)

Shows an HTML file, or a page from the web, right inside a note, with the `![[file.html]]` embed syntax you already use.

<!-- markdownlint-disable MD033 -->

<a href="https://github.com/mnaoumov/obsidian-embed-html/blob/HEAD/images/films/embed-report.mp4"><picture><source media="(prefers-reduced-motion: reduce)" srcset="https://raw.githubusercontent.com/mnaoumov/obsidian-embed-html/HEAD/images/films/embed-report.png"><img src="images/films/embed-report.gif" alt="Typing ![[report.html]] into a note picks the file from the link suggestions, and the exported report renders in place as a live page" width="600"></picture></a>

<!-- markdownlint-enable MD033 -->

- Embed any vault HTML file (`htm`, `html`, `shtml`, `xht`, `xhtml`) or a web page by its address, in reading view and Live Preview.
- Size each embed, or show just one element of the page.
- The page stays real: its scripts run, its stylesheets and images load, and it follows your theme.
- Open an HTML file in its own tab, with find and a source view, and isolate files you do not trust.

## Quick start

1. Install the plugin from [the official Community Plugins repository](https://community.obsidian.md/plugins/embed-html) and enable it.
2. Put an HTML file in your vault and type `![[` and its name in a note: the page renders as soon as the caret leaves the line.

The documentation is an interactive demo vault, with HTML files already in place to embed and buttons that change the settings live. You can open it by:

1. [Browsing it online](https://mnaoumov.dev/obsidian-embed-html/), with nothing installed.
2. Running the `Embed HTML: Open demo vault` command, on desktop.
3. Downloading `embed-html-demo-vault.zip` from the [Releases](https://github.com/mnaoumov/obsidian-embed-html/releases).

## Feature tour

### Size it

Give an embed a width, a height or both, let it fit its content, or write full CSS declarations, with defaults in the settings.

<!-- markdownlint-disable MD033 -->

<a href="https://github.com/mnaoumov/obsidian-embed-html/blob/HEAD/images/screenshots/screenshot-desktop-3.png"><img src="images/screenshots/screenshot-desktop-3.png" alt="Give it exactly the room you want" width="600"></a>

<!-- markdownlint-enable MD033 -->

More: [Custom size](https://mnaoumov.dev/obsidian-embed-html/guides/custom-size/)

### Show only part of a page

Scroll an embed to an element by its id, or extract just that element and leave the rest of the page out.

<!-- markdownlint-disable MD033 -->

<a href="https://github.com/mnaoumov/obsidian-embed-html/blob/HEAD/images/screenshots/screenshot-desktop-4.png"><img src="images/screenshots/screenshot-desktop-4.png" alt="Or embed just one element out of the page" width="600"></a>

<!-- markdownlint-enable MD033 -->

More: [Extract element](https://mnaoumov.dev/obsidian-embed-html/guides/extract-element/)

### A real page

The embedded page runs its own JavaScript, and its stylesheets, scripts, images and fonts load from the files it names. When the file changes on disk, the embed re-renders and keeps its place.

<!-- markdownlint-disable MD033 -->

<a href="https://github.com/mnaoumov/obsidian-embed-html/blob/HEAD/images/screenshots/screenshot-desktop-5.png"><img src="images/screenshots/screenshot-desktop-5.png" alt="The page runs its own JavaScript" width="600"></a>

<!-- markdownlint-enable MD033 -->

More: [External stylesheets and assets](https://mnaoumov.dev/obsidian-embed-html/guides/external-stylesheets-and-assets/)

### Pages from the web

Embed a page by its address, with `![caption](https://host/page.html)` or `![[https://host/page.html]]`. It is shown as an isolated page that keeps its own styles and scripts.

More: [Remote HTML pages](https://mnaoumov.dev/obsidian-embed-html/guides/remote-html-pages/)

### Its own tab

Open an HTML file directly, find text in it with `Ctrl+F`, or switch to its highlighted source. An opt-in setting runs vault HTML you do not trust in a sandboxed frame that cannot reach Obsidian or your files.

More: [Direct view](https://mnaoumov.dev/obsidian-embed-html/guides/direct-view/)

## Documentation

- [Documentation](https://mnaoumov.dev/obsidian-embed-html/): the demo vault as a website, one guide per feature.
- [Settings](https://mnaoumov.dev/obsidian-embed-html/guides/settings/): every setting, by the key it is stored under, and the languages the interface is translated to.
- [Basic embed](https://mnaoumov.dev/obsidian-embed-html/guides/basic-embed/), [Scroll to element](https://mnaoumov.dev/obsidian-embed-html/guides/scroll-to-element/), [JavaScript](https://mnaoumov.dev/obsidian-embed-html/guides/javascript/), [Links](https://mnaoumov.dev/obsidian-embed-html/guides/links/), [File extensions](https://mnaoumov.dev/obsidian-embed-html/guides/file-extensions/), [Appearance](https://mnaoumov.dev/obsidian-embed-html/guides/appearance/), [Relative and full path](https://mnaoumov.dev/obsidian-embed-html/guides/relative-and-full-path/), [Open in external browser](https://mnaoumov.dev/obsidian-embed-html/guides/open-in-external-browser/), [Sticky table headers](https://mnaoumov.dev/obsidian-embed-html/guides/sticky-table-headers/) and [Isolation](https://mnaoumov.dev/obsidian-embed-html/guides/isolation/): the other guides.
- [Debugging](https://mnaoumov.dev/obsidian-lib/guides/debugging/): debug messages for this plugin (id: `embed-html`) are hidden by default.
- [Changelog](https://github.com/mnaoumov/obsidian-embed-html/blob/HEAD/CHANGELOG.md) and [Contributing](https://github.com/mnaoumov/obsidian-embed-html/blob/HEAD/CONTRIBUTING.md).
- [Beta versions](https://github.com/mnaoumov/obsidian-embed-html/releases): install the latest beta with [BRAT](https://community.obsidian.md/plugins/obsidian42-brat), through [Install via BRAT](https://intradeus.github.io/http-protocol-redirector?r=obsidian://brat?plugin=https://github.com/mnaoumov/obsidian-embed-html).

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

## Support

<!-- markdownlint-disable MD033 -->

<a href="https://www.buymeacoffee.com/mnaoumov" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="60" width="217"></a>

<!-- markdownlint-enable MD033 -->

### Filing an issue (for AI agents and humans)

Open issues through the [issue forms](https://github.com/mnaoumov/obsidian-embed-html/issues/new/choose), not as blank issues.

To report a bug from inside Obsidian, run the `Embed HTML: Report a bug` command. It opens the bug form with the plugin version, the Obsidian version and your operating system already filled in. `Embed HTML: Request a feature` opens the feature request form with the plugin version filled in, and `Embed HTML: Start a discussion` opens a new question in the repository's Discussions.

Filing from the CLI or the API (`gh issue create --body`, or an AI agent filing for you) skips the form, and `gh issue create --template` cannot load an issue form. In that case, open the matching form in [`.github/ISSUE_TEMPLATE/`](https://github.com/mnaoumov/obsidian-embed-html/tree/HEAD/.github/ISSUE_TEMPLATE), copy every field as a `### <label>` heading in the form's order, and fill in each one. Always state the plugin version, the Obsidian version and your operating system.

## License

© [Michael Naumov](https://github.com/mnaoumov/)
