# Isolation

A vault HTML file is rendered as part of Obsidian itself, so a script in it can reach your notes and, on desktop, your computer. That is fine for a file you wrote. For a file you do not trust, turn on **Settings → `Embed HTML` → Isolate HTML files**: the page then runs in a sandboxed frame that cannot reach Obsidian.

The page below tries to read the name of your vault and says whether it could:

<!-- obsidian-dev-toolkit-disable-next-line demo-vault-validation/no-wikilinks -- The note teaches Obsidian's embed syntax, so the live example is written the way a reader would write it. -->
![[isolation.html]]

The embed syntax does not change: the setting applies to every vault HTML file, embedded in a note or opened in its own tab.

## Try it

The setting is off by default. These buttons flip it and re-render this note, so the answer above changes. The manual way is the toggle named above, followed by reopening the note.

```codescript-toolkit-button
---
caption: Isolate HTML files → on
---
await require('/demoSetup.ts').editSettings(app, (settings) => {
  settings.shouldIsolateHtmlFiles = true;
});
```

```codescript-toolkit-button
---
caption: Isolate HTML files → off
---
await require('/demoSetup.ts').editSettings(app, (settings) => {
  settings.shouldIsolateHtmlFiles = false;
});
```

```codescript-toolkit-button
---
caption: Reset all settings to defaults
---
await require('/demoSetup.ts').resetSettings(app);
```

## What still works

Scripts still run, and the images, fonts, scripts and stylesheets the file names in the vault still load, which is why the badge in the page above stays visible. [Auto-fit sizes](<./02 Custom Size.md>) and [scroll to element](<./03 Scroll to Element.md>) work too.

## What isolation costs

- **Stylesheets that are not openly shared**
  - a linked stylesheet must be a `.css` file in the vault, or come from a server that lets any site read it, as public CDNs do. So a page cannot read a note, or a server on your network, by linking it as a stylesheet.
- **Media and large files**
  - vault video, audio and files over 10 MB (50 MB per page) do not load.
- **Files a script asks for later**
  - nothing from the vault that a script adds after load is loaded, including modules a script imports.
- **[Extract element](<./04 Extract Element.md>)**
  - finds only elements present in the file itself, not ones a script creates.
- **Live reload**
  - a changed file still re-renders, but starts again from the top.

> [!WARNING]
>
> An isolated page can read the vault files it names and that are loaded for it.
