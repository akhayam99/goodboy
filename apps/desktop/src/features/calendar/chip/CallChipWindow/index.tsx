import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '@goodboy/ui';
import { useNow } from '../../../../shared/hooks/useNow';
import { CallChip } from '../CallChip';
import { callChipCommands, type ChipAnchor } from '../callChipCommands';
import { callChipEvents } from '../callChipEvents';
import type { ChipAction, ChipFrame } from '../callChipTypes';
import type { ChipFace } from '../chipFaceTypes';
import { TRANSCRIBE_CHIP_COPY } from '../transcribeChipCopy';

type ActParams = {
  readonly action: ChipAction;
};

type FrameParams = {
  readonly incoming: ChipFrame | null;
};

const NO_ANSWER: ChipFace = {
  kind: 'card',
  tone: 'danger',
  title: { kind: 'text', text: TRANSCRIBE_CHIP_COPY.noAnswerTitle },
  line: { kind: 'text', text: TRANSCRIBE_CHIP_COPY.noAnswerLine },
  lineClock: null,
  isLineWrapped: false,
  actions: [],
  close: { kind: 'dismiss' },
  pill: null,
};

const shownFaceOf = ({ view, isDecisionClosed }: ChipFrame): ChipFace => {
  if (isDecisionClosed && view.kind === 'card' && view.pill !== null) {
    return view.pill;
  }
  return view;
};

export const CallChipWindow = () => {
  const [shown, setShown] = useState<ChipFrame | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [anchor, setAnchor] = useState<ChipAnchor | null>(null);
  const now = useNow(1_000);
  const frame = useRef<HTMLDivElement>(null);
  const fail = useCallback(() => setHasFailed(true), []);
  const act = useCallback(
    ({ action }: ActParams): void => {
      setHasFailed(false);
      callChipCommands.act({ action }).catch(fail);
    },
    [fail],
  );

  useEffect(() => {
    document.documentElement.dataset.window = 'call-chip';
    document.getElementById('boot-shell')?.remove();
  }, []);

  useEffect(() => {
    let isLive = true;
    let stop: () => void = () => undefined;
    const show = ({ incoming }: FrameParams): void => {
      if (isLive && incoming !== null) {
        setShown(incoming);
      }
    };
    callChipEvents
      .views({ onEvent: ({ payload }) => show({ incoming: payload }) })
      .then((unlisten) => {
        stop = unlisten;
        return callChipCommands.view();
      })
      .then((incoming) => show({ incoming }))
      .catch(fail);
    return () => {
      isLive = false;
      stop();
    };
  }, [fail]);

  const isShown = shown !== null;
  useEffect(() => {
    const node = frame.current;
    if (node === null || !isShown) {
      return;
    }
    let isLive = true;
    const observer = new ResizeObserver(() => {
      const { width, height } = node.getBoundingClientRect();
      callChipCommands
        .resize({ width, height })
        .then((next) => {
          if (isLive && next !== null) {
            setAnchor(next);
          }
        })
        .catch(fail);
    });
    observer.observe(node);
    return () => {
      isLive = false;
      observer.disconnect();
    };
  }, [isShown, fail]);

  const close = useCallback((): void => {
    if (hasFailed) {
      setHasFailed(false);
      return;
    }
    callChipCommands.dismiss().catch(fail);
  }, [hasFailed, fail]);

  if (shown === null) {
    return null;
  }
  return (
    <div
      data-anchor={`${anchor?.isRight === true ? 'right' : 'left'} ${anchor?.isBottom === true ? 'bottom' : 'top'}`}
      className={cn(
        'fixed inset-0 flex',
        anchor?.isRight === true ? 'justify-end' : 'justify-start',
        anchor?.isBottom === true ? 'items-end' : 'items-start',
      )}
    >
      <div ref={frame} className="flex w-max shrink-0">
        <CallChip
          face={hasFailed ? NO_ANSWER : shownFaceOf(shown)}
          now={now}
          canClose={shown.canClose}
          onAct={act}
          onClose={close}
        />
      </div>
    </div>
  );
};
