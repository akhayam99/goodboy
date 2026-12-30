import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Button,
  FLOATING_SURFACE,
  SHELL_GUTTER_PX,
  cn,
  useFloatingPlace,
  useHoverSurface,
} from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { pageKeyOf } from '../../../../shared/dictation/pageKeyOf';
import { announce } from '../../../../shared/lib/announcer';
import { startPoll } from '../../../../shared/lib/usePoll/startPoll';

type Props = {
  readonly word: string;
  readonly field: HTMLElement;
};

const HINT_MS = 8000;
const FIELD_CHECK_MS = 500;
const GAP_PX = 8;

export const WordHintCard = ({ word, field }: Props) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isHeld, setIsHeld] = useState(false);
  const [isLearning, setIsLearning] = useState(false);
  const [hasRoom, setHasRoom] = useState(false);
  const [sizeKey, setSizeKey] = useState(0);
  const pageKey = useAppStore((state) => pageKeyOf({ state }));
  const [openedOn] = useState(pageKey);
  const hide = useAppStore((state) => state.hideVoiceWordHint);
  const isHere = pageKey === openedOn;
  const place = useFloatingPlace({
    anchor: field,
    tipRef: cardRef,
    isActive: isHere,
    side: 'top',
    alignment: 'end',
    gap: GAP_PX,
    edge: SHELL_GUTTER_PX,
    crossInset: 0,
    contentKey: sizeKey,
  });
  const maxHeight = place?.maxHeight ?? 0;

  useHoverSurface({ isActive: isHeld });

  useLayoutEffect(() => {
    setHasRoom((cardRef.current?.offsetHeight ?? 0) <= maxHeight);
  }, [maxHeight, sizeKey]);

  useEffect(() => announce({ message: `Remember ${word}?` }), [word]);

  useEffect(() => {
    if (!isHere) {
      hide();
    }
  }, [isHere, hide]);

  useEffect(() => {
    if (isHeld || isLearning) {
      return;
    }
    const timer = setTimeout(hide, HINT_MS);
    return () => clearTimeout(timer);
  }, [isHeld, isLearning, hide]);

  useEffect(() => {
    const observer = new ResizeObserver(() => setSizeKey((key) => key + 1));
    observer.observe(field);
    const stopPoll = startPoll({
      run: () => {
        if (!field.isConnected) {
          hide();
        }
      },
      everyMs: FIELD_CHECK_MS,
      gate: 'always',
      isImmediate: false,
    });
    return () => {
      observer.disconnect();
      stopPoll();
    };
  }, [field, hide]);

  const learn = async (): Promise<void> => {
    setIsLearning(true);
    const isLearned = await useAppStore.getState().learnVoiceWord({ word });
    setIsLearning(false);
    if (isLearned) {
      announce({ message: `${word} added` });
    }
  };

  if (!isHere) {
    return null;
  }
  return createPortal(
    <div
      ref={cardRef}
      data-floating-layer=""
      data-hover-surface=""
      role="group"
      aria-label="Word to remember"
      style={place === null ? undefined : { top: place.top, left: place.left }}
      className={cn(
        FLOATING_SURFACE,
        'fixed z-popover flex max-w-[420px] items-center gap-default py-tight pr-tight pl-default',
        place !== null && hasRoom ? '' : 'invisible',
      )}
      onMouseEnter={() => setIsHeld(true)}
      onMouseLeave={() => setIsHeld(false)}
      onFocus={() => setIsHeld(true)}
      onBlur={() => setIsHeld(false)}
      onMouseDown={(event) => event.preventDefault()}
    >
      <p className="min-w-0 break-words text-ui text-foreground">Remember {word}?</p>
      <Button variant="secondary" size="sm" isBusy={isLearning} onClick={() => void learn()}>
        Add word
      </Button>
    </div>,
    field.closest('dialog[open]') ?? document.body,
  );
};
