import { evalInObsidian } from 'obsidian-integration-testing';
import { getTemporaryVault } from 'obsidian-integration-testing/vitest-global-setup-plugin';
import {
  describe,
  expect,
  it
} from 'vitest';

describe('source mode (desktop)', () => {
  it('should switch the file view between the rendered page and its highlighted source, from the header and the command', async () => {
    const result = await evalInObsidian({
      callback: async ({ app, lib: { waitUntil } }) => {
        // Three waits share this ceiling, well under the transport's ~30_000 per-eval cap.
        const TIMEOUT_IN_MILLISECONDS = 6000;
        const VIEW_TYPE = 'html-file-view';
        const COMMAND_ID = 'embed-html:toggle-source-view';
        const htmlPath = 'embed-html-source-mode.html';
        const source = '<!DOCTYPE html>\n<html><body><p class="greeting">Hello &amp; <b>bye</b></p></body></html>\n';

        const existing = app.vault.getAbstractFileByPath(htmlPath);
        if (existing) {
          await app.fileManager.trashFile(existing);
        }
        const file = await app.vault.create(htmlPath, source);
        const leaf = app.workspace.getLeaf('tab');
        await leaf.openFile(file);
        await waitFor(() => leaf.view.getViewType() === VIEW_TYPE && leaf.view.containerEl.querySelector('iframe') !== null, 'the page did not render');

        const actionEl = leaf.view.containerEl.querySelector<HTMLElement>('.view-action[aria-label="Show source"]');
        if (!actionEl) {
          throw new Error('the Show source header action is missing');
        }
        actionEl.click();
        await waitFor(() => leaf.view.containerEl.querySelector(':scope .embed-html-source pre') !== null, 'the source did not render');

        const preEl = leaf.view.containerEl.querySelector(':scope .embed-html-source pre');
        const tagEl = preEl?.querySelector('.embed-html-source-tag');
        const tagColor = tagEl ? getComputedStyle(tagEl).color : '';
        const plainColor = preEl ? getComputedStyle(preEl).color : '';
        const sourceState = {
          actionLabel: actionEl.getAttribute('aria-label'),
          hasIframe: leaf.view.containerEl.querySelector('iframe') !== null,
          isSourceModeInState: leaf.getViewState().state?.['isSourceMode'],
          isTagColored: tagColor !== '' && tagColor !== plainColor,
          shownSource: preEl?.textContent
        };

        const isCommandAvailable = app.commands.executeCommandById(COMMAND_ID);
        await waitFor(() => leaf.view.containerEl.querySelector('iframe') !== null, 'the command did not bring the page back');
        const renderedState = {
          actionLabel: actionEl.getAttribute('aria-label'),
          hasSource: leaf.view.containerEl.querySelector('.embed-html-source') !== null,
          isCommandAvailable
        };

        const fileContentAfter = await app.vault.read(file);
        leaf.detach();
        await app.fileManager.trashFile(file);

        return {
          isFileUnchanged: fileContentAfter === source,
          renderedState,
          source,
          sourceState
        };

        async function waitFor(checkCondition: () => boolean, message: string): Promise<void> {
          await waitUntil({
            message,
            predicate: checkCondition,
            timeoutInMilliseconds: TIMEOUT_IN_MILLISECONDS
          });
        }
      },
      vaultPath: getTemporaryVault().path
    });

    expect(result.sourceState).toEqual({
      actionLabel: 'Show rendered page',
      hasIframe: false,
      isSourceModeInState: true,
      isTagColored: true,
      shownSource: result.source
    });
    expect(result.renderedState).toEqual({
      actionLabel: 'Show source',
      hasSource: false,
      isCommandAvailable: true
    });
    expect(result.isFileUnchanged).toBe(true);
  });
});
