import type { KeyboardEvent } from 'react';
import { promptKeyAction, type PromptFieldKind, type PromptKeyAction } from './promptKeyAction';

type Params = {
  readonly event: KeyboardEvent<HTMLTextAreaElement>;
  readonly kind: PromptFieldKind;
  readonly canSendNow: boolean;
  readonly isSubmitBlocked: boolean;
  readonly onSubmit: ((mode: Exclude<PromptKeyAction, 'none'>) => void) | undefined;
  readonly onKeyDown: ((event: KeyboardEvent<HTMLTextAreaElement>) => void) | undefined;
};

export const promptKeyDownOf = ({
  event,
  kind,
  canSendNow,
  isSubmitBlocked,
  onSubmit,
  onKeyDown,
}: Params): void => {
  onKeyDown?.(event);
  if (event.defaultPrevented || isSubmitBlocked || onSubmit === undefined) {
    return;
  }
  const action = promptKeyAction({
    event: {
      key: event.key,
      metaKey: event.metaKey,
      ctrlKey: event.ctrlKey,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      isComposing: event.nativeEvent.isComposing,
    },
    kind,
    canSendNow,
  });
  if (action === 'none') {
    return;
  }
  event.preventDefault();
  onSubmit(action);
};
