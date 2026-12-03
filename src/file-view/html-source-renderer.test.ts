import {
  describe,
  expect,
  it
} from 'vitest';

import {
  HIGHLIGHT_CHARACTER_LIMIT,
  HTML_SOURCE_CLASS,
  renderHtmlSource
} from './html-source-renderer.ts';

describe('renderHtmlSource', () => {
  it('should render the source as text with highlighted tokens', () => {
    const containerEl = createDiv();
    const source = '<p class="x"><img src=x onerror="alert(1)">text</p>';

    const sourceEl = renderHtmlSource(containerEl, source);

    expect(sourceEl.parentElement).toBe(containerEl);
    expect(sourceEl.hasClass(HTML_SOURCE_CLASS)).toBe(true);
    const preEl = sourceEl.querySelector('pre');
    expect(preEl?.textContent).toBe(source);
    expect(preEl?.querySelector('img')).toBeNull();
    expect(preEl?.querySelector(`.${HTML_SOURCE_CLASS}-tag`)?.textContent).toBe('p');
    expect(preEl?.querySelector(`.${HTML_SOURCE_CLASS}-attribute`)?.textContent).toBe('class');
    expect(preEl?.querySelector(`.${HTML_SOURCE_CLASS}-string`)?.textContent).toBe('"x"');
  });

  it('should show the source past the highlight limit as plain text', () => {
    const containerEl = createDiv();
    const tail = '<b>tail</b>';
    const source = 'a'.repeat(HIGHLIGHT_CHARACTER_LIMIT) + tail;

    const preEl = renderHtmlSource(containerEl, source).querySelector('pre');

    expect(preEl?.textContent).toBe(source);
    expect(preEl?.querySelector(`.${HTML_SOURCE_CLASS}-tag`)).toBeNull();
  });
});
