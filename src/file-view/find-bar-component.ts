/**
 * @file
 *
 * The find bar of the HTML file view.
 *
 * Ported from Any Viewer's `src/search.ts` (https://github.com/tingke/obsidian-any-viewer), under its license:
 *
 * MIT License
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
 * Changed from the original: the matches are painted with the CSS Custom Highlight API in the framed document
 * (`embed/find-in-document.ts`) instead of wrapping text in `<mark>` elements, and the bar says when the document cannot be
 * searched at all.
 */

import { ComponentEx } from '@mnaoumov/obsidian-lib/components/component-ex';
import { t } from '@mnaoumov/obsidian-lib/i18n/i18n';
import {
  debounce,
  setIcon
} from 'obsidian';

import type {
  FindDirection,
  FindRequest,
  FindResult,
  FindSession
} from '../embed/find-in-document.ts';

/**
 * The class of the find bar's root element.
 */
export const FIND_BAR_CLASS = 'embed-html-find-bar';

const HIDDEN_CLASS = 'embed-html-find-bar-hidden';
const FIND_DEBOUNCE_IN_MILLISECONDS = 200;

/**
 * The page the find bar searches.
 */
export interface FindTarget {
  /**
   * Searches the page.
   *
   * @param request - What to search for, and where to report it.
   * @returns The search, or `null` when there is no page to search.
   */
  readonly find: (request: FindRequest) => FindSession | null;

  /**
   * Returns what the bar should say when there is no page to search on purpose.
   *
   * @returns The text, or `null` when the page is only not loaded yet.
   */
  readonly getUnavailableText: () => null | string;
}

interface FindBarComponentConstructorParams {
  readonly findTarget: FindTarget;
  readonly parentEl: HTMLElement;
  readonly placeBeforeEl: HTMLElement;
}

/**
 * A find bar that searches the rendered page, counts the matches and jumps between them.
 */
export class FindBarComponent extends ComponentEx {
  /**
   * The bar's root element.
   */
  public readonly el: HTMLElement;

  private count = 0;
  private readonly countEl: HTMLElement;
  private currentIndex = -1;
  private readonly findTarget: FindTarget;
  private readonly inputEl: HTMLInputElement;
  private isBarOpen = false;
  private isRunPending = false;
  private readonly runDebounced = debounce(
    () => {
      this.run();
    },
    FIND_DEBOUNCE_IN_MILLISECONDS,
    true
  );

  private session: FindSession | null = null;

  public constructor(params: FindBarComponentConstructorParams) {
    super();
    this.findTarget = params.findTarget;

    this.el = createDiv({ cls: [FIND_BAR_CLASS, HIDDEN_CLASS] });
    params.parentEl.insertBefore(this.el, params.placeBeforeEl);

    const findInPageText = t(($) => $.findBar.findInPage);
    const fieldEl = this.el.createDiv({ cls: 'embed-html-find-field' });
    setIcon(fieldEl.createSpan({ cls: 'embed-html-find-field-icon' }), 'search');
    this.inputEl = fieldEl.createEl('input', {
      attr: {
        'aria-label': findInPageText,
        'placeholder': findInPageText,
        'spellcheck': 'false',
        'type': 'search'
      },
      cls: 'embed-html-find-input'
    });
    this.countEl = this.el.createSpan({ cls: 'embed-html-find-count' });

    this.createButton('arrow-up', t(($) => $.findBar.previousMatch), () => {
      this.navigate(-1);
    });
    this.createButton('arrow-down', t(($) => $.findBar.nextMatch), () => {
      this.navigate(1);
    });
    this.createButton('x', t(($) => $.findBar.close), () => {
      this.close();
    });

    this.register(() => {
      this.runDebounced.cancel();
      this.clearPainted();
      this.el.remove();
    });
  }

  /**
   * Hides the bar and removes the painted matches.
   */
  public close(): void {
    if (!this.isBarOpen) {
      return;
    }
    this.isBarOpen = false;
    this.runDebounced.cancel();
    this.clearPainted();
    this.count = 0;
    this.currentIndex = -1;
    this.el.addClass(HIDDEN_CLASS);
  }

  /**
   * Returns the text of the match count, such as `2 / 5`.
   *
   * @returns The count text.
   */
  public getCountText(): string {
    return this.countEl.getText();
  }

  /**
   * Returns the query in the field.
   *
   * @returns The query.
   */
  public getQuery(): string {
    return this.inputEl.value;
  }

  /**
   * Whether the bar is shown.
   *
   * @returns Whether the bar is open.
   */
  public isOpen(): boolean {
    return this.isBarOpen;
  }

  /**
   * Moves to the next or previous match, wrapping around.
   *
   * @param direction - `1` for the next match, `-1` for the previous one.
   */
  public navigate(direction: FindDirection): void {
    this.session?.navigate(direction);
  }

  public override onload(): void {
    super.onload();
    this.registerDomEvent(this.inputEl, 'input', () => {
      this.isRunPending = true;
      this.runDebounced();
    });
    this.registerDomEvent(this.inputEl, 'keydown', ($event) => {
      this.handleKeyDown($event);
    });
  }

  /**
   * Shows the bar and focuses its field, selecting the query in it.
   *
   * @param initialQuery - A query to search for instead of the one in the field, such as the text selected in the
   * page. An empty one keeps the field as it is.
   */
  public open(initialQuery = ''): void {
    const wasOpen = this.isBarOpen;
    const shouldReplaceQuery = initialQuery.trim() !== '' && initialQuery !== this.inputEl.value;
    if (shouldReplaceQuery) {
      this.inputEl.value = initialQuery;
    }
    this.isBarOpen = true;
    this.el.removeClass(HIDDEN_CLASS);
    this.inputEl.focus();
    this.inputEl.select();
    if (wasOpen && !shouldReplaceQuery) {
      return;
    }

    this.runDebounced.cancel();
    this.run();
  }

  /**
   * Searches again, keeping the current match where the document still has it, as after the page reloads.
   */
  public rerun(): void {
    if (this.isBarOpen) {
      this.run(this.currentIndex);
    }
  }

  /**
   * Replaces the query and searches at once.
   *
   * @param query - The new query.
   */
  public setQuery(query: string): void {
    this.inputEl.value = query;
    this.runDebounced.cancel();
    this.run();
  }

  private clearPainted(): void {
    this.session?.clear();
    this.session = null;
  }

  private createButton(icon: string, label: string, onClick: () => void): void {
    const buttonEl = this.el.createEl('button', {
      attr: { 'aria-label': label },
      cls: 'clickable-icon'
    });
    setIcon(buttonEl, icon);
    this.registerDomEvent(buttonEl, 'click', onClick);
  }

  private handleKeyDown($event: KeyboardEvent): void {
    if ($event.key === 'Enter') {
      $event.preventDefault();
      // Enter right after typing searches at once and lands on the first match, rather than skipping past it.
      if (this.isRunPending) {
        this.runDebounced.cancel();
        this.run();
        return;
      }
      this.navigate($event.shiftKey ? -1 : 1);
    } else if ($event.key === 'Escape') {
      $event.preventDefault();
      this.close();
    }
  }

  private run(preferredIndex = 0): void {
    this.isRunPending = false;
    this.clearPainted();
    this.count = 0;
    this.currentIndex = -1;
    this.el.toggleClass('is-unavailable', false);

    if (!this.inputEl.value.trim()) {
      this.updateCount();
      return;
    }

    // An isolated page answers later. Until then the count is blank, and a rerun in between keeps the same match.
    this.currentIndex = preferredIndex;
    this.countEl.setText('');
    const session = this.findTarget.find({
      onResult: (result) => {
        this.showResult(result);
      },
      preferredIndex,
      query: this.inputEl.value
    });
    this.session = session;
    if (session) {
      return;
    }

    const unavailableText = this.findTarget.getUnavailableText();
    if (unavailableText === null) {
      this.updateCount();
    } else {
      this.el.toggleClass('is-unavailable', true);
      this.countEl.setText(unavailableText);
    }
  }

  private showResult(result: FindResult): void {
    this.count = result.count;
    this.currentIndex = result.currentIndex;
    this.updateCount();
  }

  private updateCount(): void {
    // Silent until there is a query, as Obsidian's own editor search is.
    if (!this.inputEl.value.trim()) {
      this.countEl.setText('');
      return;
    }
    this.countEl.setText(this.count === 0 ? '0 / 0' : `${String(this.currentIndex + 1)} / ${String(this.count)}`);
  }
}
