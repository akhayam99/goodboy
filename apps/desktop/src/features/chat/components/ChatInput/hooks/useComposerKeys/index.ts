import type { RefObject } from 'react';
import { useDeskField } from '../../../../../decisions/decisionSurfaces';
import { composerKeyDown } from '../../composerKeyDown';

type Params = {
  readonly wrapperRef: RefObject<HTMLElement | null>;
  readonly isEmpty: boolean;
  readonly isPopoverOpen: boolean;
  readonly onEscape: () => boolean;
  readonly setValue: (value: string) => void;
};

export const useComposerKeys = ({
  wrapperRef,
  isEmpty,
  isPopoverOpen,
  onEscape,
  setValue,
}: Params): ReturnType<typeof composerKeyDown> => {
  const onDecisionKey = useDeskField({
    fieldRef: wrapperRef,
    isEmpty,
    onWrite: ({ text }) => setValue(text),
  });
  return composerKeyDown({ popoverOpen: isPopoverOpen, onEscape, onDecisionKey });
};
