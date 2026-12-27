import type { KeyboardEvent } from 'react';
import { isTypingTarget } from '../../../shared/keyboard/isTypingTarget';

type TargetParams = {
  readonly target: EventTarget | null;
};

type Params = {
  readonly event: KeyboardEvent<HTMLDivElement>;
  readonly container: HTMLDivElement | null;
};

const isControl = ({ target }: TargetParams): boolean =>
  target instanceof HTMLElement && target.closest('button, a, summary') !== null;

export const pressPrimary = ({ event, container }: Params): void => {
  const isPlainEnter =
    event.key === 'Enter' &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.shiftKey &&
    !event.nativeEvent.isComposing;
  if (!isPlainEnter || isTypingTarget(event.target) || isControl({ target: event.target })) {
    return;
  }
  const primary = container?.querySelector<HTMLButtonElement>(
    '[data-launch-primary]:not(:disabled)',
  );
  if (primary === null || primary === undefined) {
    return;
  }
  event.preventDefault();
  primary.click();
};
