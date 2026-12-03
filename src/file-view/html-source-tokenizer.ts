/**
 * @file
 *
 * Splits HTML source into display tokens for the file view's source mode.
 *
 * Ported from `Any Viewer` (https://github.com/tingke/obsidian-any-viewer, `src/html.ts`, `tokenizeHtmlSource`),
 * under the MIT License:
 *
 * Copyright (c) 2026 tingke
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
 * documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
 * rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to
 * permit persons to whom the Software is furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
 * Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
 * WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
 * COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
 * OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 *
 * Changed here: typed tokens, and a quoted attribute value may hold `<` and `>`.
 */

/**
 * One display token of HTML source.
 */
export interface HtmlSourceToken {
  /**
   * The token kind, or `null` for plain text.
   */
  readonly kind: HtmlSourceTokenKind;

  /**
   * The token text, exactly as it appears in the source.
   */
  readonly text: string;
}

/**
 * The kind of an HTML source token, or `null` for plain text.
 */
export type HtmlSourceTokenKind = 'attribute' | 'comment' | 'doctype' | 'punctuation' | 'string' | 'tag' | null;

const MARKUP_REGEXP = /(?<comment><!--[\s\S]*?(?:-->|$))|(?<doctype><!doctype[^>]*>)|(?<tagOpen><\/?)(?<tagName>[a-zA-Z][\w:.-]*)(?<attributes>(?:"[^"]*"|'[^']*'|[^"'<>])*?)(?<tagClose>\/?>)|(?<text>[^<]+)|</gi;
const ATTRIBUTE_REGEXP = /(?<name>[a-zA-Z_:@][-\w:.@]*)|(?<equals>=)|(?<value>"[^"]*"|'[^']*')|\s+|[^\s"'=]+/g;

/**
 * Splits HTML source into display tokens: comments, doctype, tag names, attribute names and values, punctuation and
 * plain text. It is a tokenizer good enough for display, not a parser. Joining the token texts gives the source back.
 *
 * @param source - The HTML source.
 * @returns The tokens, in source order.
 */
export function tokenizeHtmlSource(source: string): HtmlSourceToken[] {
  const tokens: HtmlSourceToken[] = [];
  for (const [whole, comment, doctype, tagOpen, tagName, attributes, tagClose, text] of source.matchAll(MARKUP_REGEXP)) {
    if (comment !== undefined) {
      tokens.push({ kind: 'comment', text: comment });
    } else if (doctype !== undefined) {
      tokens.push({ kind: 'doctype', text: doctype });
    } else if (tagOpen !== undefined && tagName !== undefined && attributes !== undefined && tagClose !== undefined) {
      tokens.push(
        { kind: 'punctuation', text: tagOpen },
        { kind: 'tag', text: tagName },
        ...tokenizeAttributes(attributes),
        { kind: 'punctuation', text: tagClose }
      );
    } else if (text === undefined) {
      tokens.push({ kind: 'punctuation', text: whole });
    } else {
      tokens.push({ kind: null, text });
    }
  }
  return tokens;
}

function getAttributeTokenKind(name: string | undefined, equals: string | undefined, value: string | undefined): HtmlSourceTokenKind {
  if (name !== undefined) {
    return 'attribute';
  }
  if (equals !== undefined) {
    return 'punctuation';
  }
  if (value !== undefined) {
    return 'string';
  }
  return null;
}

function tokenizeAttributes(attributes: string): HtmlSourceToken[] {
  return Array.from(attributes.matchAll(ATTRIBUTE_REGEXP), ([whole, name, equals, value]) => ({
    kind: getAttributeTokenKind(name, equals, value),
    text: whole
  }));
}
