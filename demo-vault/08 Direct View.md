# Direct View

Besides embedding, you can open HTML files directly in Obsidian as a view.

Click any HTML file in the file explorer to open it in a dedicated HTML viewer tab — the same rendering engine used for embeds.

Try opening these files directly:

- `html/basic.html`
- `html/javascript.html`
- `html/sections.html`

## Find in the page

In an open HTML file, press `Ctrl+F` (`Cmd+F` on macOS), click the search button in the view header, or run the `Embed HTML: Find in HTML file` command. A find bar opens above the page:

1. Type to highlight every match. The bar shows which match you are on and how many there are, such as `2 / 5`.
2. Press Enter, or click the down arrow, to go to the next match. Press Shift+Enter, or click the up arrow, to go back.
3. Press Escape, or click the close button, to close the bar and clear the highlights.

Text you selected in the page becomes the query when the bar opens. Open `html/sections.html` and search for `section` to try it.

It works while the **Isolate HTML files** setting is on too, with one difference: Obsidian cannot read an isolated page, so the selected text becomes the query only when you press `Ctrl+F` (`Cmd+F`) inside the page.

While the source is shown, as described below, the bar says that find is not available.

## Open in a new tab

By default, opening an HTML file replaces the current tab. The **Open in new tab** setting makes it open in a new tab instead. Toggle it with the buttons below, then open an HTML file from the file explorer to see the difference.

```codescript-toolkit-button
---
caption: Open HTML files in a new tab
---
await require('/demoSetup.ts').editSettings(app, (settings) => {
  settings.shouldOpenInNewTab = true;
});
```

```codescript-toolkit-button
---
caption: Open HTML files in the current tab
---
await require('/demoSetup.ts').editSettings(app, (settings) => {
  settings.shouldOpenInNewTab = false;
});
```

## View the source

An open HTML file can show its source instead of the rendered page: click the code button in the tab's header, or run the `Embed HTML: Toggle source view` command. The source is syntax-highlighted in your theme's code colors and can be selected and copied. Click the button again, now a book, to go back to the page. The file is only read, never changed.

```codescript-toolkit-button
---
caption: Open basic.html as source
---
const file = app.vault.getFileByPath('html/basic.html');
if (!file) {
  throw new Error('html/basic.html is missing');
}
const leaf = app.workspace.getLeaf('tab');
await leaf.openFile(file, { state: { isSourceMode: true } });
```
