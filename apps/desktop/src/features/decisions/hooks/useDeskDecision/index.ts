import {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { useEscapeLayer } from '@goodboy/ui';
import type { DeskDecision } from '../../decisionDesk';
import { hearsKeys } from '../../../../shared/keyboard/hearsKeys';
import { useAppStore } from '../../../../store';
import { isFidoAsking } from '../../../../store/slices/voice/card/isFidoAsking';
import { DecisionDeskContext } from '../../decisionDeskContext';

type Params = {
  readonly id: string;
  readonly short: string;
  readonly isOpen: boolean;
  readonly hasMark: boolean;
  readonly decision: DeskDecision;
};

type Result = Readonly<{
  cardRef: RefObject<HTMLElement | null>;
  isKeyLive: boolean;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}>;

type EventParams = {
  readonly event: KeyboardEvent<HTMLElement>;
};

const isWritingIn = ({ event }: EventParams): boolean =>
  event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;

const isPressOfButton = ({ event }: EventParams): boolean =>
  event.key === 'Enter' &&
  event.target instanceof HTMLElement &&
  event.target.closest('button, a') !== null &&
  event.target.closest('[data-choice-row][data-marked="true"]') === null;

export const useDeskDecision = ({ id, short, isOpen, hasMark, decision }: Params): Result => {
  const desk = useContext(DecisionDeskContext);
  const cardRef = useRef<HTMLElement | null>(null);
  const latest = useRef(decision);
  useLayoutEffect(() => {
    latest.current = decision;
  });

  useEffect(() => {
    const element = cardRef.current;
    if (desk === null || !isOpen || element === null) {
      return undefined;
    }
    return desk.place({ view: { id, short, element }, read: () => latest.current });
  }, [desk, id, short, isOpen]);

  useEffect(() => {
    if (desk === null || !isOpen) {
      return undefined;
    }
    return () => {
      if (document.activeElement === document.body) {
        desk.focusField();
      }
    };
  }, [desk, id, isOpen]);

  const subscribe = useCallback(
    (listener: () => void) => desk?.subscribe({ listener }) ?? (() => undefined),
    [desk],
  );
  useEscapeLayer(() => desk?.clear({ id }), desk !== null && isOpen && hasMark);

  const isFieldEmpty = useSyncExternalStore(subscribe, () => desk?.isFieldEmpty() ?? true);

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>): void => {
      if (desk === null || event.defaultPrevented || isWritingIn({ event })) {
        return;
      }
      if (!hearsKeys({ state: useAppStore.getState(), element: event.currentTarget })) {
        return;
      }
      if (event.key === 'Enter' && event.repeat) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const hasModifier = event.metaKey || event.ctrlKey || event.altKey;
      if (isPressOfButton({ event })) {
        return;
      }
      if (desk.press({ id, key: event.key, hasModifier, isOnCard: true })) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (event.key.length === 1 && event.key !== ' ' && !hasModifier) {
        desk.focusField();
      }
    },
    [desk, id],
  );

  const isFidoFirst = useAppStore((state) => isFidoAsking({ state }));

  return { cardRef, isKeyLive: desk !== null && isFieldEmpty && !isFidoFirst, onKeyDown };
};
