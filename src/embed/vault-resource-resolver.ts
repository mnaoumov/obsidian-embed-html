/**
 * Finds the vault file a resource URL names, for what an isolated page may be given.
 */

import type {
  App,
  TFile
} from 'obsidian';

/**
 * Maps URLs on Obsidian's resource host to files Obsidian indexes in the vault (never `.obsidian`, never outside it).
 */
export class VaultResourceResolver {
  private readonly app: App;
  private readonly baseUrl: URL;
  private readonly rootPath: null | string;

  /**
   * @param app - The app.
   * @param file - A vault file, whose own resource URL tells where the vault's folder is served.
   */
  public constructor(app: App, file: TFile) {
    this.app = app;
    this.baseUrl = new URL(app.vault.getResourcePath(file));
    const resourcePath = decodePath(this.baseUrl.pathname);
    // What precedes the vault-relative path in the file's own URL is the vault's folder.
    this.rootPath = resourcePath?.endsWith(`/${file.path}`) ? resourcePath.slice(0, -file.path.length) : null;
  }

  /**
   * Checks whether Obsidian's resource host, which serves any file on the device, serves a URL.
   *
   * @param url - The absolute URL.
   * @returns Whether the resource host serves it.
   */
  public checkIsResourceHost(url: URL): boolean {
    return url.protocol === this.baseUrl.protocol && url.host === this.baseUrl.host;
  }

  /**
   * Finds the vault file a URL names.
   *
   * @param url - The absolute URL.
   * @returns The file, or `null` when the URL names none.
   */
  public resolveFile(url: URL): null | TFile {
    const path = decodePath(url.pathname);
    return path === null || this.rootPath === null || !this.checkIsResourceHost(url) || !path.startsWith(this.rootPath)
      ? null
      : this.app.vault.getFileByPath(path.slice(this.rootPath.length));
  }

  /**
   * Resolves a reference against the file's location.
   *
   * @param reference - A URL, possibly relative.
   * @returns The absolute URL, or `null` when the reference is not a URL.
   */
  public resolveUrl(reference: string): null | URL {
    try {
      return new URL(reference, this.baseUrl);
    } catch {
      return null;
    }
  }
}

function decodePath(path: string): null | string {
  try {
    return decodeURIComponent(path);
  } catch {
    return null;
  }
}
