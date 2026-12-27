import {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { DecisionDeskContext } from '../../decisionDeskContext';

type WriteParams = {
  readonly text: string;
};

type Params = {
  readonly fieldRef: RefObject<HTMLElement | null>;
  readonly isEmpty: boolean;
  readonly onWrite: (params: WriteParams) => void;
};

type KeyHandler = (event: KeyboardEvent<HTMLTextAreaElement>) => boolean;

export const useDeskField = ({ fieldRef, isEmpty, onWrite }: Params): KeyHandler => {
  const desk = useContext(DecisionDeskContext);
  const latest = useRef({ isEmpty, onWrite });
  useLayoutEffect(() => {
    latest.current = { isEmpty, onWrite };
  });
  useEffect(
    () =>
      desk?.attachField({
        field: {
          isEmpty: () => latest.current.isEmpty,
          write: ({ text }) => latest.current.onWrite({ text }),
          focus: () => fieldRef.current?.querySelector('textarea')?.focus({ preventScroll: true }),
        },
      }),
    [desk, fieldRef],
  );
  useEffect(() => desk?.notify(), [desk, isEmpty]);
  return useCallback(
    (event) => {
      if (desk === null || event.nativeEvent.isComposing || event.shiftKey) {
        return false;
      }
      if (event.key === 'Enter' && event.repeat) {
        return true;
      }
      return desk.press({
        key: event.key,
        hasModifier: event.metaKey || event.ctrlKey || event.altKey,
        isFromField: true,
      });
    },
    [desk],
  );
};
