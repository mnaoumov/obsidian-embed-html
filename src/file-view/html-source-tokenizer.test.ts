import {
  describe,
  expect,
  it
} from 'vitest';

import { tokenizeHtmlSource } from './html-source-tokenizer.ts';

describe('tokenizeHtmlSource', () => {
  it('should split a tag into punctuation, name, attributes and values', () => {
    expect(tokenizeHtmlSource('<a href="x.html" hidden>')).toEqual([
      { kind: 'punctuation', text: '<' },
      { kind: 'tag', text: 'a' },
      { kind: null, text: ' ' },
      { kind: 'attribute', text: 'href' },
      { kind: 'punctuation', text: '=' },
      { kind: 'string', text: '"x.html"' },
      { kind: null, text: ' ' },
      { kind: 'attribute', text: 'hidden' },
      { kind: 'punctuation', text: '>' }
    ]);
  });

  it('should tokenize closing and self-closing tags', () => {
    expect(tokenizeHtmlSource('</p><br/>')).toEqual([
      { kind: 'punctuation', text: '</' },
      { kind: 'tag', text: 'p' },
      { kind: 'punctuation', text: '>' },
      { kind: 'punctuation', text: '<' },
      { kind: 'tag', text: 'br' },
      { kind: 'punctuation', text: '/>' }
    ]);
  });

  it('should keep a quoted attribute value holding > in one string token', () => {
    const tokens = tokenizeHtmlSource('<div title="a > b">x</div>');
    expect(tokens).toContainEqual({ kind: 'string', text: '"a > b"' });
    expect(tokens).toContainEqual({ kind: null, text: 'x' });
  });

  it('should tokenize comments, an unclosed comment and the doctype', () => {
    expect(tokenizeHtmlSource('<!DOCTYPE html><!-- a <b> -->')).toEqual([
      { kind: 'doctype', text: '<!DOCTYPE html>' },
      { kind: 'comment', text: '<!-- a <b> -->' }
    ]);
    expect(tokenizeHtmlSource('<!-- open')).toEqual([{ kind: 'comment', text: '<!-- open' }]);
  });

  it('should treat a stray < as punctuation and text as plain', () => {
    expect(tokenizeHtmlSource('1 < 2')).toEqual([
      { kind: null, text: '1 ' },
      { kind: 'punctuation', text: '<' },
      { kind: null, text: ' 2' }
    ]);
  });

  it('should leave an unquoted value and stray attribute text plain', () => {
    expect(tokenizeHtmlSource('<a x=1 "y">')).toEqual([
      { kind: 'punctuation', text: '<' },
      { kind: 'tag', text: 'a' },
      { kind: null, text: ' ' },
      { kind: 'attribute', text: 'x' },
      { kind: 'punctuation', text: '=' },
      { kind: null, text: '1' },
      { kind: null, text: ' ' },
      { kind: 'string', text: '"y"' },
      { kind: 'punctuation', text: '>' }
    ]);
  });

  it('should give the source back when the token texts are joined', () => {
    const source = '<!doctype html>\n<html lang="en"><head><style>a > b { color: red; }</style></head>'
      + '<body data-x=\'1\'><!-- c --><p>Hi & bye</p><script>if (a < b) {}</script></body></html>';
    expect(tokenizeHtmlSource(source).map((token) => token.text).join('')).toBe(source);
  });
});
