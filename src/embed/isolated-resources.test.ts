import type {
  App,
  TFile
} from 'obsidian';

import { strictProxy } from '@mnaoumov/typescript-test-toolkit/strict-proxy';
import {
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { inlineIsolatedResourcesAsync } from './isolated-resources.ts';

const ROOT_URL = 'app://hash/C:/My%20Vault/';
const HTML_PATH = 'pages/page.html';
const MAX_FILE_SIZE_IN_BYTES = 10_485_760;
const CONTENT = 'abc';
const CONTENT_BASE64 = btoa(CONTENT);
const PNG_DATA_URL = `data:image/png;base64,${CONTENT_BASE64}`;
const SVG_DATA_URL = `data:image/svg+xml;base64,${CONTENT_BASE64}`;
const JS_DATA_URL = `data:text/javascript;base64,${CONTENT_BASE64}`;
const WOFF2_DATA_URL = `data:font/woff2;base64,${CONTENT_BASE64}`;

interface RunParams {
  readonly body: string;
  readonly files?: Record<string, number>;
  readonly resourceUrl?: string;
  readonly unreadablePath?: string;
}

interface RunResult {
  readonly doc: Document;
  readonly readBinary: ReturnType<typeof vi.fn>;
}

async function run(params: RunParams): Promise<RunResult> {
  const files = new Map(
    Object.entries(params.files ?? { 'a.js': 1, 'img/A b.PNG': 1, 'note.md': 1, 'pages/a.png': 1, 'pages/a.svg': 1, 'pages/f.woff2': 1 }).map(([path, size]) => [
      path,
      strictProxy<TFile>({ extension: path.split('.').at(-1) ?? '', path, stat: { ctime: 0, mtime: 0, size } })
    ])
  );
  const readBinary = vi.fn((file: TFile) => file.path === params.unreadablePath ? Promise.reject(new Error('unreadable')) : Promise.resolve(new TextEncoder().encode(CONTENT).buffer));
  const app = strictProxy<App>({
    vault: strictProxy<App['vault']>({
      getFileByPath: (path: string) => files.get(path) ?? null,
      getResourcePath: () => params.resourceUrl ?? `${ROOT_URL}${HTML_PATH}?123`,
      readBinary
    })
  });
  const doc = new DOMParser().parseFromString(`<html><head></head><body>${params.body}</body></html>`, 'text/html');
  await inlineIsolatedResourcesAsync({ app, doc, file: strictProxy<TFile>({ path: HTML_PATH }) });
  return { doc, readBinary };
}

async function runSrc(src: string, params: Partial<RunParams> = {}): Promise<null | string> {
  const { doc } = await run({ ...params, body: `<img src="${src}">` });
  return doc.querySelector('img')?.getAttribute('src') ?? null;
}

describe('inlineIsolatedResourcesAsync', () => {
  it('should inline scripts as data URLs, keeping their other attributes', async () => {
    const { doc } = await run({ body: '<script defer src="../a.js"></script>' });
    const scriptEl = doc.querySelector('script');
    expect(scriptEl?.getAttribute('src')).toBe(JS_DATA_URL);
    expect(scriptEl?.defer).toBe(true);
  });

  it('should inline every kind of image reference', async () => {
    const { doc } = await run({
      body: '<img src="a.png"><input type="image" src="a.png"><video poster="a.png"></video><svg><image href="a.png"/><image xlink:href="a.png"/></svg>'
        + '<picture><source srcset="a.png 1x, missing.png 2x,a.svg"></picture>'
    });
    expect(doc.querySelector('img')?.getAttribute('src')).toBe(PNG_DATA_URL);
    expect(doc.querySelector('input')?.getAttribute('src')).toBe(PNG_DATA_URL);
    expect(doc.querySelector('video')?.getAttribute('poster')).toBe(PNG_DATA_URL);
    const [hrefEl, xlinkEl] = doc.querySelectorAll('image');
    expect(hrefEl?.getAttribute('href')).toBe(PNG_DATA_URL);
    expect(xlinkEl?.getAttribute('xlink:href')).toBe(PNG_DATA_URL);
    expect(doc.querySelector('source')?.getAttribute('srcset')).toBe(`${PNG_DATA_URL} 1x, missing.png 2x, ${SVG_DATA_URL}`);
  });

  it('should inline images and fonts named by CSS', async () => {
    const { doc } = await run({
      body: `<style>@font-face { src: url("${ROOT_URL}pages/f.woff2") } p { background: url(missing.png) } i { mask: url(#m) }</style><div style="background: url('a.svg#part')"></div>`
    });
    expect(doc.querySelector('style')?.textContent).toBe(`@font-face { src: url("${WOFF2_DATA_URL}") } p { background: url(missing.png) } i { mask: url(#m) }`);
    expect(doc.querySelector('div')?.getAttribute('style')).toContain(`${SVG_DATA_URL}#part`);
  });

  it('should decode the path and read each file once', async () => {
    const { doc, readBinary } = await run({ body: '<img src="../img/A%20b.PNG?v=1"><img src="../img/A b.PNG">' });
    expect([...doc.querySelectorAll('img')].map((el) => el.getAttribute('src'))).toEqual([PNG_DATA_URL, PNG_DATA_URL]);
    expect(readBinary).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a note', '../note.md'],
    ['a script where an image belongs', '../a.js'],
    ['a missing file', 'missing.png'],
    ['a remote file', 'https://example.com/C:/My%20Vault/pages/a.png'],
    ['another host', 'app://other/C:/My%20Vault/pages/a.png'],
    ['a file outside the vault', '../../a.png'],
    ['an invalid URL', 'http://['],
    ['a malformed escape', '%E0%A4%A.png'],
    ['an empty reference', ''],
    ['a data URL', 'data:image/png;base64,AA==']
  ])('should leave %s alone', async (_name, src) => {
    expect(await runSrc(src)).toBe(src);
  });

  it('should leave an unreadable file alone', async () => {
    expect(await runSrc('a.png', { unreadablePath: 'pages/a.png' })).toBe('a.png');
  });

  it('should leave everything alone when the vault folder cannot be derived', async () => {
    expect(await runSrc('a.png', { resourceUrl: 'app://hash/elsewhere.html' })).toBe('a.png');
    expect(await runSrc('a.png', { resourceUrl: 'app://hash/%E0%A4%A/pages/page.html' })).toBe('a.png');
  });

  it('should cap the size of one file', async () => {
    expect(await runSrc('a.png', { files: { 'pages/a.png': MAX_FILE_SIZE_IN_BYTES } })).toBe(PNG_DATA_URL);
    expect(await runSrc('a.png', { files: { 'pages/a.png': MAX_FILE_SIZE_IN_BYTES + 1 } })).toBe('a.png');
  });

  it('should cap the total size, counting each reference', async () => {
    const { doc } = await run({ body: '<img src="a.png">'.repeat(6), files: { 'pages/a.png': MAX_FILE_SIZE_IN_BYTES } });
    const sources = [...doc.querySelectorAll('img')].map((el) => el.getAttribute('src'));
    expect(sources).toEqual([PNG_DATA_URL, PNG_DATA_URL, PNG_DATA_URL, PNG_DATA_URL, PNG_DATA_URL, 'a.png']);
  });
});
