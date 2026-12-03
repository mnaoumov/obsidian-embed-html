/**
 * Makes vault images, scripts and fonts work in an isolated frame.
 *
 * An isolated document has an opaque origin, and Obsidian's resource host serves nothing to it: a relative
 * `<img>` or `<script src>` fails to load. `blob:` URLs fail there as well, because they belong to the
 * parent's origin. `data:` URLs do load, so the parent, which can still read the vault, replaces each
 * reference with one before the document is framed.
 *
 * A script keeps its `src` as a `data:` URL rather than becoming an inline script: `defer`, `async` and
 * `type="module"` then keep their meaning, and the code needs no escaping.
 *
 * The framed document is untrusted, and its scripts can read every `data:` URL placed in it. So only a file
 * Obsidian indexes in the vault is ever read (never `.obsidian`), and only when its extension fits the place
 * that names it, so a page cannot obtain a note by writing `<img src="note.md">`.
 */

import type {
  App,
  TFile
} from 'obsidian';

import { getMandatoryNamedGroup } from '@mnaoumov/typescript-lib/reg-exp';
import { arrayBufferToBase64 } from 'obsidian';

import { replaceCssUrlsAsync } from '../stylesheets/css-inliner.ts';

interface InlineIsolatedResourcesAsyncParams {
  readonly app: App;

  /**
   * The document to rewrite, with its stylesheets already inlined.
   */
  readonly doc: Document;

  /**
   * The HTML file the document came from. References resolve against its location.
   */
  readonly file: TFile;
}

/**
 * The largest file that is inlined, 10 MiB.
 */
const MAX_FILE_SIZE_IN_BYTES = 10_485_760;

/**
 * The most that is inlined into one document, 50 MiB, counting a file once per reference.
 */
const MAX_TOTAL_SIZE_IN_BYTES = 52_428_800;

type MimeTypes = ReadonlyMap<string, string>;

const IMAGE_MIME_TYPES: MimeTypes = new Map([
  ['apng', 'image/apng'],
  ['avif', 'image/avif'],
  ['bmp', 'image/bmp'],
  ['gif', 'image/gif'],
  ['ico', 'image/x-icon'],
  ['jpeg', 'image/jpeg'],
  ['jpg', 'image/jpeg'],
  ['png', 'image/png'],
  ['svg', 'image/svg+xml'],
  ['webp', 'image/webp']
]);

const CSS_MIME_TYPES: MimeTypes = new Map([
  ...IMAGE_MIME_TYPES,
  ['otf', 'font/otf'],
  ['ttf', 'font/ttf'],
  ['woff', 'font/woff'],
  ['woff2', 'font/woff2']
]);

const SCRIPT_MIME_TYPES: MimeTypes = new Map([
  ['js', 'text/javascript'],
  ['mjs', 'text/javascript']
]);

interface ResourceAttribute {
  readonly mimeTypes: MimeTypes;
  readonly name: string;
  readonly selector: string;
}

const RESOURCE_ATTRIBUTES: readonly ResourceAttribute[] = [
  { mimeTypes: SCRIPT_MIME_TYPES, name: 'src', selector: 'script[src]' },
  { mimeTypes: IMAGE_MIME_TYPES, name: 'src', selector: 'img[src], input[type="image" i][src]' },
  { mimeTypes: IMAGE_MIME_TYPES, name: 'poster', selector: 'video[poster]' },
  { mimeTypes: IMAGE_MIME_TYPES, name: 'href', selector: 'image' },
  { mimeTypes: IMAGE_MIME_TYPES, name: 'xlink:href', selector: 'image' }
];

const SRCSET_ATTRIBUTE = 'srcset';
const STYLE_ATTRIBUTE = 'style';

// One `srcset` candidate: a URL, which may hold commas but does not end in one, and its descriptor.
const SRCSET_CANDIDATE_REG_EXP = /(?<url>[^\s,](?:\S*[^\s,])?)(?<descriptor>(?:\s+[^\s,]+)*)/g;

class IsolatedResourceInliner {
  private readonly dataUrls = new Map<string, null | string>();
  private readonly doc: Document;
  private remainingSizeInBytes = MAX_TOTAL_SIZE_IN_BYTES;
  private readonly resourceUrl: string;
  private readonly rootPath: null | string;

  public constructor(private readonly params: InlineIsolatedResourcesAsyncParams) {
    this.doc = params.doc;
    this.resourceUrl = params.app.vault.getResourcePath(params.file);
    const resourcePath = decodePath(new URL(this.resourceUrl).pathname);
    // What precedes the vault-relative path in the file's own URL is the vault's folder.
    this.rootPath = resourcePath?.endsWith(`/${params.file.path}`) ? resourcePath.slice(0, -params.file.path.length) : null;
  }

  public async inlineAsync(): Promise<void> {
    if (this.rootPath === null) {
      return;
    }

    for (const attribute of RESOURCE_ATTRIBUTES) {
      for (const el of this.doc.querySelectorAll(attribute.selector)) {
        await rewriteAttributeAsync(el, attribute.name, async (value) => this.toDataUrlAsync(value, attribute.mimeTypes));
      }
    }

    for (const el of this.doc.querySelectorAll('img[srcset], source[srcset]')) {
      await rewriteAttributeAsync(el, SRCSET_ATTRIBUTE, async (value) => this.inlineSrcsetAsync(value));
    }

    for (const el of this.doc.querySelectorAll('style')) {
      el.textContent = await this.inlineCssAsync(el.textContent);
    }

    for (const el of this.doc.querySelectorAll(`[${CSS.escape(STYLE_ATTRIBUTE)}]`)) {
      await rewriteAttributeAsync(el, STYLE_ATTRIBUTE, async (value) => this.inlineCssAsync(value));
    }
  }

  private async inlineCssAsync(css: string): Promise<string> {
    return await replaceCssUrlsAsync(css, async (url) => this.toDataUrlAsync(url, CSS_MIME_TYPES));
  }

  private async inlineSrcsetAsync(srcset: string): Promise<string> {
    const candidates: string[] = [];
    for (const match of srcset.matchAll(SRCSET_CANDIDATE_REG_EXP)) {
      const url = getMandatoryNamedGroup(match, 'url');
      const dataUrl = await this.toDataUrlAsync(url, IMAGE_MIME_TYPES);
      candidates.push(`${dataUrl ?? url}${getMandatoryNamedGroup(match, 'descriptor')}`);
    }
    return candidates.join(', ');
  }

  private async readDataUrlAsync(file: TFile, mimeType: string): Promise<null | string> {
    const cached = this.dataUrls.get(file.path);
    if (cached !== undefined) {
      return cached;
    }

    let dataUrl: null | string = null;
    try {
      dataUrl = `data:${mimeType};base64,${arrayBufferToBase64(await this.params.app.vault.readBinary(file))}`;
    } catch {
      // An unreadable file leaves the reference as it was, like a missing one.
    }
    this.dataUrls.set(file.path, dataUrl);
    return dataUrl;
  }

  private resolveFile(url: URL): null | TFile {
    const path = decodePath(url.pathname);
    const baseUrl = new URL(this.resourceUrl);
    return path === null || this.rootPath === null || url.protocol !== baseUrl.protocol || url.host !== baseUrl.host || !path.startsWith(this.rootPath) ? null : this.params.app.vault.getFileByPath(path.slice(this.rootPath.length));
  }

  private async toDataUrlAsync(reference: string, mimeTypes: MimeTypes): Promise<null | string> {
    // An empty reference and a bare fragment name the document itself, not a resource.
    if (reference.trim() === '' || reference.startsWith('#')) {
      return null;
    }

    let url: URL;
    try {
      url = new URL(reference, this.resourceUrl);
    } catch {
      return null;
    }

    const file = this.resolveFile(url);
    const mimeType = mimeTypes.get(file?.extension.toLowerCase() ?? '');
    if (!file || mimeType === undefined || file.stat.size > Math.min(MAX_FILE_SIZE_IN_BYTES, this.remainingSizeInBytes)) {
      return null;
    }

    const dataUrl = await this.readDataUrlAsync(file, mimeType);
    if (dataUrl === null) {
      return null;
    }
    this.remainingSizeInBytes -= file.stat.size;
    // The fragment picks a part of an SVG image.
    return dataUrl + url.hash;
  }
}

/**
 * Replaces the vault images, scripts and fonts a document names with `data:` URLs.
 *
 * A reference that is remote, missing, of another type or over the size limit is left as it was.
 *
 * @param params - The document, the file it came from and the app.
 */
export async function inlineIsolatedResourcesAsync(params: InlineIsolatedResourcesAsyncParams): Promise<void> {
  await new IsolatedResourceInliner(params).inlineAsync();
}

function decodePath(path: string): null | string {
  try {
    return decodeURIComponent(path);
  } catch {
    return null;
  }
}

async function rewriteAttributeAsync(el: Element, name: string, rewriteAsync: (value: string) => Promise<null | string>): Promise<void> {
  const value = await rewriteAsync(el.getAttribute(name) ?? '');
  if (value !== null) {
    el.setAttribute(name, value);
  }
}
