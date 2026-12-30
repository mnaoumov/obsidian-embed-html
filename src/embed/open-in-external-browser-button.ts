import { t } from '@mnaoumov/obsidian-lib/i18n/i18n';
import { ButtonComponent } from 'obsidian';

/**
 * The class every "Open in external browser" button carries, for a vault file and a remote page alike, so a CSS
 * snippet can restyle the button (its color, say) with one selector.
 */
export const OPEN_IN_EXTERNAL_BROWSER_BUTTON_CLASS = 'embed-html-open-in-external-browser';

/**
 * The class of a container that holds an embed's frame, with the "Open in external browser" button above it when
 * the button is shown. `styles/main.scss` stacks the two in a column whose frame shrinks to the space the button
 * leaves, so a `height: 100%` frame does not overflow its container by the button's height: past the container's
 * bottom edge, which a hover popover clips, the frame's horizontal scrollbar would be out of reach.
 */
export const FRAME_HOST_CLASS = 'embed-html-frame-host';

/**
 * Renders the "Open in external browser" button into an embed's container.
 *
 * @param containerEl - The embed's container.
 * @param onClick - What a click does.
 * @returns The button.
 */
export function addOpenInExternalBrowserButton(containerEl: HTMLElement, onClick: (event_: MouseEvent) => void): ButtonComponent {
  return new ButtonComponent(containerEl).setButtonText(t(($) => $.openInExternalBrowser)).setClass(OPEN_IN_EXTERNAL_BROWSER_BUTTON_CLASS).onClick(onClick);
}
