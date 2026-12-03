/**
 * Reads a stylesheet for an isolated page.
 *
 * The page is untrusted, and its scripts can read every stylesheet inlined into it. So this reads only what the page
 * may know:
 * - a `.css` file Obsidian indexes in the vault;
 * - a `data:` stylesheet, which the page already holds;
 * - a remote stylesheet whose server lets any site read it (CORS), which the page could fetch itself. `requestUrl`
 *   ignores CORS, so with it a page could read a server on the user's own network.
 */

import type { TFile } from 'obsidian';

import type { VaultResourceResolver } from '../embed/vault-resource-resolver.ts';

interface ReadIsolatedStylesheetTextAsyncParams {
  /**
   * Reads a vault file.
   */
  readonly readBinaryAsync: (file: TFile) => Promise<ArrayBuffer>;

  readonly resolver: VaultResourceResolver;

  /**
   * The absolute URL of the stylesheet.
   */
  readonly url: string;
}

const CSS_EXTENSION = 'css';
const CSS_MIME_TYPE_REG_EXP = /^text\/css\s*(?:;|$)/i;
const DATA_PROTOCOL = 'data:';
const REMOTE_PROTOCOLS: ReadonlySet<string> = new Set(['http:', 'https:']);

/**
 * Reads the text of a stylesheet, if the isolated page may have it.
 *
 * @param params - The stylesheet's URL, and how to read the vault.
 * @returns The text, or `null` when the page may not have it or it cannot be read.
 */
export async function readIsolatedStylesheetTextAsync(params: ReadIsolatedStylesheetTextAsyncParams): Promise<null | string> {
  try {
    const url = new URL(params.url);

    // Checked before anything is fetched: the resource host serves any file, and on Android it is an `http:` address.
    if (params.resolver.checkIsResourceHost(url)) {
      const file = params.resolver.resolveFile(url);
      return file?.extension.toLowerCase() === CSS_EXTENSION ? new TextDecoder().decode(await params.readBinaryAsync(file)) : null;
    }

    const isRemote = REMOTE_PROTOCOLS.has(url.protocol) && url.origin !== activeWindow.location.origin;
    if (!isRemote && url.protocol !== DATA_PROTOCOL) {
      return null;
    }

    const response = await activeWindow.fetch(url.href, {
      credentials: 'omit',
      mode: 'cors',
      referrerPolicy: 'no-referrer'
    });
    return response.ok && CSS_MIME_TYPE_REG_EXP.test(response.headers.get('Content-Type') ?? '') ? (await response.text()) : null;
  } catch {
    return null;
  }
}
