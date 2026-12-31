import { useEscapeLayer } from '@goodboy/ui';
import { useEffect, useRef, useState, type FocusEvent, type RefObject } from 'react';
import { isTextEntryTarget } from '../../../../shared/keyboard/isTypingTarget';
import { focusedElement } from '../../../../shared/utils/focusedElement';
import { hasFieldFocus } from '../../../../shared/utils/hasFieldFocus';

type Params = {
  readonly focusAsks: number;
  readonly isHidden: boolean;
};

type KeepParams = {
  readonly task: () => Promise<boolean>;
};

type HereParams = {
  readonly from: HTMLElement | null;
};

type ReplyFocus = {
  readonly boxRef: RefObject<HTMLDivElement | null>;
  readonly isFocused: boolean;
  readonly onFocus: () => void;
  readonly onBlur: (event: FocusEvent<HTMLDivElement>) => void;
  readonly focusField: () => void;
  readonly keepField: (params: KeepParams) => Promise<boolean>;
};

export const useReplyFocus = ({ focusAsks, isHidden }: Params): ReplyFocus => {
  const boxRef = useRef<HTMLDivElement>(null);
  const [isFocused, setIsFocused] = useState(false);
  const wantsFocus = useRef(focusAsks > 0);
  const takenAsks = useRef(focusAsks);
  const wasHidden = useRef(isHidden);
  useEscapeLayer(() => focusedElement()?.blur(), isFocused && !isHidden);

  useEffect(() => {
    const isAskedNow = focusAsks > takenAsks.current;
    const hasComeBack = wasHidden.current && !isHidden;
    takenAsks.current = focusAsks;
    wasHidden.current = isHidden;
    wantsFocus.current = wantsFocus.current || isAskedNow;
    const box = boxRef.current;
    if (isHidden || box === null || (!wantsFocus.current && !hasComeBack)) {
      return;
    }
    const field = box.querySelector('textarea');
    if (!isAskedNow && hasFieldFocus({ besides: field })) {
      wantsFocus.current = false;
      return;
    }
    if (field !== null) {
      wantsFocus.current = false;
      field.focus();
      return;
    }
    if (hasComeBack) {
      wantsFocus.current = false;
      box.querySelector('button')?.focus();
    }
  });

  const focusField = (): void => {
    const field = boxRef.current?.querySelector('textarea') ?? null;
    wantsFocus.current = field === null;
    field?.focus();
  };
  const isStillHere = ({ from }: HereParams): boolean => {
    const focused = focusedElement();
    if (boxRef.current === null) {
      return false;
    }
    return focused === null ? !isTextEntryTarget(from) : boxRef.current.contains(focused);
  };

  return {
    boxRef,
    isFocused,
    onFocus: () => setIsFocused(true),
    onBlur: ({ currentTarget, relatedTarget }) => {
      if (currentTarget.contains(relatedTarget) || currentTarget.contains(focusedElement())) {
        return;
      }
      setIsFocused(false);
    },
    focusField,
    keepField: async ({ task }) => {
      const from = focusedElement();
      const isDone = await task();
      if (isDone && isStillHere({ from })) {
        focusField();
      }
      return isDone;
    },
  };
};
