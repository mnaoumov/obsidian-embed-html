import type {
  App,
  TFile
} from 'obsidian';

import { strictProxy } from '@mnaoumov/typescript-test-toolkit/strict-proxy';
import { requestUrl } from 'obsidian';
import {
  afterEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { VaultResourceResolver } from '../embed/vault-resource-resolver.ts';
import { readIsolatedStylesheetTextAsync } from './isolated-stylesheet-reader.ts';

// A thin stub of `requestUrl`, so that a test sees whether the reader went around CORS.
vi.mock('obsidian', async (importOriginal) => ({
  ...(await importOriginal<typeof import('obsidian')>()),
  requestUrl: vi.fn()
}));

const CSS = 'h1 { color: red; }';
const UTF8_BOM = [0xEF, 0xBB, 0xBF];
const HTML_PATH = 'pages/page.html';
const ROOT_URL = 'app://hash/C:/My%20Vault/';
const REMOTE_URL = 'https://cdn.example.com/main.css';

interface MockFetchParams {
  readonly contentType?: null | string;
  readonly isOk?: boolean;
}

interface ReadParams {
  readonly rootUrl?: string;
  readonly url: string;
}

function mockFetch(params: MockFetchParams = {}): ReturnType<typeof vi.fn> {
  const headers = new Headers();
  if (params.contentType !== null) {
    headers.set('Content-Type', params.contentType ?? 'text/css; charset=utf-8');
  }
  const fetch = vi.fn(() => Promise.resolve({ headers, ok: params.isOk ?? true, text: () => Promise.resolve(CSS) }));
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

async function read(params: ReadParams): Promise<null | string> {
  const paths = new Set(['a b.CSS', 'note.md']);
  const app = strictProxy<App>({
    vault: strictProxy<App['vault']>({
      getFileByPath: (path: string) => paths.has(path) ? strictProxy<TFile>({ extension: path.split('.').at(-1) ?? '', path }) : null,
      getResourcePath: () => `${params.rootUrl ?? ROOT_URL}${HTML_PATH}?123`
    })
  });
  return await readIsolatedStylesheetTextAsync({
    readBinaryAsync: () => Promise.resolve(new Uint8Array([...UTF8_BOM, ...new TextEncoder().encode(CSS)]).buffer),
    resolver: new VaultResourceResolver(app, strictProxy<TFile>({ path: HTML_PATH })),
    url: params.url
  });
}

describe('readIsolatedStylesheetTextAsync', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should read a vault stylesheet through the vault', async () => {
    const fetch = mockFetch();
    expect(await read({ url: `${ROOT_URL}a%20b.CSS?v=1` })).toBe(CSS);
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    ['a note', `${ROOT_URL}note.md`],
    ['a file that is not in the vault index', `${ROOT_URL}.obsidian/snippets/a.css`],
    ['a file outside the vault', 'app://hash/C:/other/a.css'],
    ['another app host', 'app://other/C:/My%20Vault/a%20b.CSS'],
    ['a local file URL', 'file:///C:/My%20Vault/a%20b.CSS'],
    ['a blob URL', 'blob:app://obsidian.md/1'],
    ['a page of Obsidian itself', `${location.origin}/app.css`],
    ['an invalid URL', 'http://[']
  ])('should refuse %s without fetching it', async (_name, url) => {
    const fetch = mockFetch();
    expect(await read({ url })).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('should treat an http resource host as the vault, not as a remote server', async () => {
    const fetch = mockFetch();
    const rootUrl = 'http://resources.local/_capacitor_file_/vault/';
    expect(await read({ rootUrl, url: `${rootUrl}a%20b.CSS` })).toBe(CSS);
    expect(await read({ rootUrl, url: `${rootUrl}note.md` })).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([REMOTE_URL, 'https://example.com/a.css', 'data:text/css,h1{}'])('should fetch %s under CORS, without credentials', async (url) => {
    const fetch = mockFetch();
    expect(await read({ url })).toBe(CSS);
    expect(fetch).toHaveBeenCalledExactlyOnceWith(url, { credentials: 'omit', mode: 'cors', referrerPolicy: 'no-referrer' });
    expect(requestUrl).not.toHaveBeenCalled();
  });

  it('should refuse a response that is not a stylesheet', async () => {
    mockFetch({ contentType: 'text/html' });
    expect(await read({ url: REMOTE_URL })).toBeNull();
    mockFetch({ contentType: null });
    expect(await read({ url: REMOTE_URL })).toBeNull();
  });

  it('should refuse a failed response', async () => {
    mockFetch({ isOk: false });
    expect(await read({ url: REMOTE_URL })).toBeNull();
  });

  it('should not fall back when CORS rejects the request', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
    expect(await read({ url: REMOTE_URL })).toBeNull();
    expect(requestUrl).not.toHaveBeenCalled();
  });
});
